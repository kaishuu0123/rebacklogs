# refs: https://qiita.com/mnishiguchi/items/e15bbef61287f84b546e
module OAuthService
  # 外部アカウントで来た人が、どのユーザーになるかを決める
  class GetOAuthUser
    # 入れられないとき。message は、画面に出す文の翻訳キー
    class Refused < StandardError; end

    def self.call(auth, invite_token: nil)
      new(auth, invite_token).call
    end

    def initialize(auth, invite_token)
      @auth = auth
      @invite_token = invite_token
      @connection = AuthConnection.for(auth.provider)
    end

    def call
      # 認証データに対応する SocialProfile を探し、なければ作る
      profile = SocialProfile.find_for_oauth(@auth)
      return profile.user if profile.user

      SocialProfile.transaction do
        profile.user = user_with_same_email || new_user
        profile.save!
      end
      profile.user
    end

    private

    # IdP が確認したメール。GitHub と Google は、確認できたものだけを info.email に入れる
    def verified_email
      @auth.info.email.presence
    end

    def user_with_same_email
      return unless @connection.link_by_email? && verified_email

      User.find_by('lower(email) = ?', verified_email.downcase)
    end

    def new_user
      return invited_user if @invite_token.present?

      case @connection.policy
      when 'create' then create_user(pending: false)
      when 'approval' then create_user(pending: true)
      else raise Refused, 'message.external_login_refused'
      end
    end

    # 招待した人は、接続の扱いによらず、すぐに使える
    def invited_user
      invitation = Invitation.find_usable(@invite_token)
      raise Refused, 'message.invitation_invalid' unless invitation

      invitation.with_lock do
        raise Refused, 'message.invitation_invalid' unless invitation.usable?

        create_user(pending: false).tap { |user| invitation.use!(user) }
      end
    end

    # 確認できたメールがあれば、そのまま使えるアカウントを作る。
    # なければ仮のメールを入れておき、あとで本人に入れてもらう(finish_signup)。
    # パスワードは使わないので、ランダムのものを入れておく。
    def create_user(pending:)
      user = User.new(username: available_username, email: verified_email,
                      password: Devise.friendly_token[0, 20], pending_approval: pending)
      user.skip_create_default_group = true

      if verified_email && user.valid?
        user.save!
        user.create_default_group
      else
        user.email = "#{User::TEMP_EMAIL_PREFIX}-#{@auth.uid}-#{@auth.provider}.com"
        # 仮のメールを保存するため、検証を通さない
        user.save(validate: false)
      end
      user
    end

    # ユーザー名に使える文字だけにして、重ならないようにする
    def available_username
      candidates = [@auth.info.nickname, @auth.info.name, verified_email.to_s.split('@').first]
      base = candidates.map { |value| value.to_s.gsub(/[^a-zA-Z0-9_-]+/, '-').gsub(/\A-+|-+\z/, '') }
                       .find(&:present?) || 'user'

      name = base
      number = 1
      name = "#{base}-#{number += 1}" while User.exists?(['lower(username) = ?', name.downcase])
      name
    end
  end
end
