require 'rails_helper'

# 外部ログイン（GitHub、Google）のあとで、どのユーザーに入るかを決める処理のテスト。
#
RSpec.describe OAuthService::GetOAuthUser do
  def auth_hash(provider: 'github', uid: '1001', name: 'octo-user', email: nil, flags: {})
    info = { name:, image: 'https://example.com/avatar.png' }
    info[:email] = email if email
    info.merge!(flags)

    OmniAuth::AuthHash.new(
      provider:,
      uid:,
      info:,
      credentials: { token: 'dummy-token' },
      extra: { raw_info: { name: } }
    )
  end

  # DB に値を入れた接続は、決めないと「作らない」になる
  before { AuthConnection.create!(kind: 'github', client_id: 'id', client_secret: 'secret', new_user_policy: 'create') }

  describe 'はじめての外部アカウント' do
    context 'メールが届かないとき' do
      it '仮のメールでユーザーを作り、外部アカウントを紐づける' do
        user = nil
        expect { user = described_class.call(auth_hash) }
          .to change(User, :count).by(1)
          .and change(SocialProfile, :count).by(1)

        expect(user.username).to eq('octo-user')
        expect(user.email).to start_with(User::TEMP_EMAIL_PREFIX)
        expect(user.email_verified?).to be(false)
        expect(SocialProfile.find_by(provider: 'github', uid: '1001').user).to eq(user)
      end
    end

    context '確認されていないメールが、既存ユーザーと同じとき' do
      it '既存ユーザーには紐づけず、別のユーザーを作る' do
        existing = create(:user, email: 'same@example.com')

        user = described_class.call(auth_hash(email: 'same@example.com'))

        expect(user).not_to eq(existing)
        expect(user.email).to start_with(User::TEMP_EMAIL_PREFIX)
      end
    end
  end

  describe 'すでに紐づいている外部アカウント' do
    it '紐づいたユーザーを返し、ユーザーを増やさない' do
      first = described_class.call(auth_hash)

      second = nil
      expect do
        expect { second = described_class.call(auth_hash) }.not_to change(User, :count)
      end.not_to change(SocialProfile, :count)

      expect(second).to eq(first)
    end
  end

  describe '確認されたメールが届くとき' do
    it 'すぐに使えるアカウントを作る' do
      user = described_class.call(auth_hash(email: 'new@example.com'))

      expect(user.email).to eq('new@example.com')
      expect(user.personal_group).to be_present
    end

    it '紐づけを切っていれば、同じメールの既存ユーザーには入れない' do
      existing = create(:user, email: 'same@example.com')

      user = described_class.call(auth_hash(email: 'same@example.com'))

      expect(user).not_to eq(existing)
      expect(user.email).to start_with(User::TEMP_EMAIL_PREFIX)
    end

    it '紐づけを入れていれば、大文字小文字を問わず、その人になる' do
      AuthConnection.for('github').update!(link_by_email: true, new_user_policy: 'none')
      existing = create(:user, email: 'same@example.com')

      expect(described_class.call(auth_hash(email: 'Same@Example.com'))).to eq(existing)
    end
  end

  describe '初めて来た人の扱い' do
    it '承認待ちにする' do
      AuthConnection.for('github').update!(new_user_policy: 'approval')

      expect(described_class.call(auth_hash)).to be_pending_approval
    end

    it '作らないときは、何も残さない' do
      AuthConnection.for('github').update!(new_user_policy: 'none')

      expect do
        expect { described_class.call(auth_hash) }.to raise_error(described_class::Refused)
      end.not_to(change { [User.count, SocialProfile.count] })
    end

    it '招待リンクがあれば、作らない設定でも 1 人だけ作る' do
      AuthConnection.for('github').update!(new_user_policy: 'none')
      token = Invitation.issue!(days: 7, created_by: create(:admin_user)).token

      user = described_class.call(auth_hash, invite_token: token)

      expect(user).not_to be_pending_approval
      expect { described_class.call(auth_hash(uid: '1002'), invite_token: token) }
        .to raise_error(described_class::Refused)
    end
  end

  it 'ユーザー名は、使える文字にして重ならないようにする' do
    create(:user, username: 'Octo-Cat')

    user = described_class.call(auth_hash(name: 'octo cat'))

    expect(user.username).to eq('octo-cat-2')
  end
end
