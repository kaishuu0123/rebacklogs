require 'rails_helper'

RSpec.describe 'Profiles', type: :request do
  let(:user) { create(:user) }

  describe 'GET /profiles' do
    context 'ログイン済み' do
      before { sign_in user }

      it '200 を返す' do
        get profiles_path
        expect(response).to have_http_status(:ok)
      end
    end

    context '未ログイン' do
      it 'ログインページにリダイレクトする' do
        get profiles_path
        expect(response).to redirect_to(new_user_session_path)
      end
    end
  end

  describe 'PATCH /profiles' do
    context 'ログイン済み' do
      before { sign_in user }

      it 'ユーザー名を更新できる' do
        patch profiles_path, params: { user: { username: 'newname' } }
        expect(user.reload.username).to eq('newname')
      end
    end
  end
end

RSpec.describe '画面のメッセージの言語', type: :request do
  let(:user) { create(:user) }

  it '日本語の画面では、日本語で出る' do
    sign_in user
    patch '/profiles', params: { user: { username: user.username } }, headers: { 'Accept-Language' => 'ja' }

    expect(flash[:notice]).to eq(I18n.t('message.profile_updated', locale: :ja))
  end
end
