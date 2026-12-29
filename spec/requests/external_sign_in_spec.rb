require 'rails_helper'

# IdP から戻ってきたあと。IdP の応答は OmniAuth の test_mode で作る
RSpec.describe 'Signing in through GitHub', type: :request do
  before do
    Rails.application.reload_routes_unless_loaded
    OmniAuth.config.test_mode = true
    OmniAuth.config.mock_auth[:github] = OmniAuth::AuthHash.new(
      provider: 'github', uid: '1', info: { nickname: 'octo', email: email }, credentials: {}, extra: { raw_info: {} }
    )
  end

  after do
    OmniAuth.config.test_mode = false
    OmniAuth.config.mock_auth[:github] = nil
  end

  let(:email) { 'octo@example.com' }
  let!(:connection) do
    AuthConnection.create!(kind: 'github', client_id: 'id', client_secret: 'secret', new_user_policy: 'create')
  end

  def sign_in_with_github(query = '')
    post "/users/auth/github#{query}"
    follow_redirect!
  end

  def signed_in?
    get edit_user_registration_path
    response.ok?
  end

  it 'signs a new person in' do
    sign_in_with_github

    expect(response).to redirect_to(root_path)
    expect(signed_in?).to be(true)
  end

  it 'holds a new person for approval' do
    connection.update!(new_user_policy: 'approval')

    sign_in_with_github

    expect(response).to redirect_to(new_user_session_path)
    expect(flash[:alert]).to eq(I18n.t('devise.failure.pending_approval'))
    expect(signed_in?).to be(false)
  end

  it 'tells a person it cannot let in' do
    connection.update!(new_user_policy: 'none')

    sign_in_with_github

    expect(flash[:alert]).to eq(I18n.t('message.external_login_refused'))
    expect(User.count).to eq(0)
  end

  it 'uses the invitation the person came with' do
    connection.update!(new_user_policy: 'none')
    invitation = Invitation.issue!(days: 7, created_by: create(:admin_user))

    get new_user_registration_path(invite: invitation.token)
    expect(response.body).to include("/users/auth/github?invite=#{invitation.token}")
    sign_in_with_github("?invite=#{invitation.token}")

    expect(invitation.reload.used_at).to be_present
    expect(signed_in?).to be(true)
  end

  it 'lets nobody in through a connection that was turned off' do
    connection.update!(enabled: false)

    sign_in_with_github

    expect(User.count).to eq(0)
  end

  context 'without a verified email' do
    let(:email) { nil }

    it 'asks for the email, and does not sign in a person waiting for approval' do
      connection.update!(new_user_policy: 'approval')
      sign_in_with_github
      user = User.last
      expect(response).to redirect_to(finish_signup_path(user, provider: 'github'))

      patch finish_signup_path(user, provider: 'github'), params: { user: { username: 'octo', email: 'me@example.com' } }

      expect(response).to redirect_to(new_user_session_path)
      expect(signed_in?).to be(false)
    end
  end
end
