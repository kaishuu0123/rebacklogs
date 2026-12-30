require 'rails_helper'

RSpec.describe 'Registration with approval', type: :request do
  let!(:admin) { create(:admin_user) }

  after { Setting.local_new_user_policy = '' }

  def sign_up
    post user_registration_path, params: {
      user: { username: 'newcomer', email: 'newcomer@example.com', password: 'password123', password_confirmation: 'password123' }
    }
    User.find_by(username: 'newcomer')
  end

  def log_in
    post user_session_path, params: { user: { login: 'newcomer', password: 'password123' } }
    get profiles_path
  end

  it 'signs the new user in when registration is open' do
    expect(sign_up).not_to be_pending_approval
    get profiles_path
    expect(response).to have_http_status(:ok)
  end

  it 'keeps the new user out until approved' do
    Setting.local_new_user_policy = 'approval'
    user = sign_up
    expect(user).to be_pending_approval
    expect(response).to redirect_to(new_user_session_path)

    log_in
    expect(response).to redirect_to(new_user_session_path)

    sign_in admin
    patch application_settings_user_managements_approve_path(user)
    sign_out admin

    log_in
    expect(response).to have_http_status(:ok)
  end

  it 'does not let others approve' do
    Setting.local_new_user_policy = 'approval'
    user = sign_up
    sign_in create(:user)

    patch application_settings_user_managements_approve_path(user)

    expect(user.reload).to be_pending_approval
  end

  it 'saves the policy from the local login page, refusing unknown ones' do
    sign_in admin

    patch application_settings_local_login_path, params: { new_user_policy: 'approval' }
    expect(Setting.local_new_user_policy).to eq('approval')

    patch application_settings_local_login_path, params: { new_user_policy: 'nobody' }
    expect(response).to have_http_status(:bad_request)
    expect(Setting.local_new_user_policy).to eq('approval')
  end

  it 'does not let others change the policy' do
    sign_in create(:user)

    patch application_settings_local_login_path, params: { new_user_policy: 'none' }

    expect(Setting.local_new_user_policy).to eq('')
  end
end
