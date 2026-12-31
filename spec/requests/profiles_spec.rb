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

RSpec.describe 'パスワードの変更', type: :request do
  let(:user) { create(:user) }

  def change_password
    patch '/profiles/update_password',
          params: { user: { current_password: 'password123', password: 'newpass12345', password_confirmation: 'newpass12345' } }
  end

  it '変更した画面は、ログインしたまま' do
    post user_session_path, params: { user: { login: user.email, password: 'password123' } }
    change_password
    get '/profiles'

    expect(response).to have_http_status(:ok)
    expect(user.reload.valid_password?('newpass12345')).to be(true)
  end

  it 'ほかの端末のログインは切れる' do
    other = open_session
    other.post user_session_path, params: { user: { login: user.email, password: 'password123' } }
    post user_session_path, params: { user: { login: user.email, password: 'password123' } }

    change_password
    other.get '/profiles'

    expect(other.response.status).to eq(302)
    expect(other.response.location).to end_with(new_user_session_path)
  end
end
