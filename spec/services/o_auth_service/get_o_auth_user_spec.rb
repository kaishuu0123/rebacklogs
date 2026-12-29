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

  # メールの一致による紐づけは、接続の設定と一緒に作る。それまでは紐づけない
  it 'does not link to an existing user by email' do
    existing = create(:user, email: 'same@example.com')
  
    user = described_class.call(auth_hash(email: 'same@example.com', flags: { verified: true }))
  
    expect(user).not_to eq(existing)
    expect(user.email).to start_with(User::TEMP_EMAIL_PREFIX)
  end
end
