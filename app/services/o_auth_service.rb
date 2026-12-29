# refs: https://qiita.com/mnishiguchi/items/e15bbef61287f84b546e
module OAuthService
  class GetOAuthUser
    def self.call(auth)
      # 認証データに対応する SocialProfile を探し、なければ作る
      profile = SocialProfile.find_for_oauth(auth)
      user = profile.user || create_new_user(auth)

      unless profile.persisted?
        profile.user = user
        profile.save!
      end

      user
    end

    class << self
      private

      # メールは後で本人に入れてもらうので、今は仮のものを入れておく。
      # TEMP_EMAIL_PREFIX を手掛かりに、仮のものかどうかを判別する。
      # パスワードは使わないので、ランダムのものを入れておく。
      def create_new_user(auth)
        user = User.new(
          username: auth.extra.raw_info.name,
          email: "#{User::TEMP_EMAIL_PREFIX}-#{auth.uid}-#{auth.provider}.com",
          password: Devise.friendly_token[0, 20]
        )
        user.skip_create_default_group = true
        # 仮のメールを保存するため、検証を通さない
        user.save(validate: false)
        user
      end
    end
  end
end
