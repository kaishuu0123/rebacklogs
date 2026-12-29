require 'rails_helper'

RSpec.describe 'New user policy fixed by the environment', type: :request do
  let!(:admin) { create(:admin_user) }

  after do
    ENV.delete_if { |name, _| name.start_with?(NewUserPolicy::PREFIX) }
    Setting.local_new_user_policy = ''
  end

  def sign_up
    post user_registration_path, params: {
      user: { username: 'newcomer', email: 'newcomer@example.com', password: 'password123', password_confirmation: 'password123' }
    }
    User.find_by(username: 'newcomer')
  end

  it 'wins over the value saved on the screen' do
    Setting.local_new_user_policy = 'create'
    ENV['REBACKLOGS_NEW_USER_POLICY_LOCAL'] = 'none'

    expect(sign_up).to be_nil
  end

  it 'treats an empty value as not set' do
    ENV['REBACKLOGS_NEW_USER_POLICY_LOCAL'] = ''

    expect(sign_up).to be_present
  end

  it 'shows the local policy as fixed and refuses to change it' do
    ENV['REBACKLOGS_NEW_USER_POLICY_LOCAL'] = 'approval'
    sign_in admin

    get application_settings_local_login_path
    expect(response.body).to include('REBACKLOGS_NEW_USER_POLICY_LOCAL')
    expect(response.body).to match(/<fieldset[^>]+disabled/)

    patch application_settings_local_login_path, params: { new_user_policy: 'create' }
    expect(response).to have_http_status(:bad_request)
    expect(Setting.local_new_user_policy).to eq('')
  end

  it 'fixes an external method, keeping the value saved on the screen' do
    connection = AuthConnection.create!(kind: 'google_oauth2', client_id: 'id', client_secret: 'secret', new_user_policy: 'none')
    ENV['REBACKLOGS_NEW_USER_POLICY_GOOGLE'] = 'approval'
    sign_in admin

    get edit_application_settings_external_login_path('google_oauth2')
    expect(response.body).to include('REBACKLOGS_NEW_USER_POLICY_GOOGLE')

    patch application_settings_external_login_path('google_oauth2'),
          params: { connection: { enabled: '1', client_id: 'id', new_user_policy: 'create' } }

    expect(connection.reload.policy).to eq('approval')
    expect(connection.new_user_policy).to eq('none')
  end

  describe 'the check at boot' do
    it 'accepts the three values and empty ones' do
      env = { 'REBACKLOGS_NEW_USER_POLICY_LOCAL' => 'none', 'REBACKLOGS_NEW_USER_POLICY_OIDC' => '' }

      expect { NewUserPolicy.check_environment!(env) }.not_to raise_error
    end

    it 'stops on a mistyped value or name' do
      [
        { 'REBACKLOGS_NEW_USER_POLICY_SAML' => 'aproval' },
        { 'REBACKLOGS_NEW_USER_POLICY_GITHUB' => 'None' },
        { 'REBACKLOGS_NEW_USER_POLICY_GOOGEL' => 'none' }
      ].each do |env|
        expect { NewUserPolicy.check_environment!(env) }.to raise_error(NewUserPolicy::InvalidEnvironment, /#{env.keys.first}/)
      end
    end
  end
end
