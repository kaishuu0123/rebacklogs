require 'rails_helper'

# 管理画面の外部ログイン
RSpec.describe 'External login settings', type: :request do
  let(:admin) { create(:admin_user) }

  before do
    Rails.application.reload_routes_unless_loaded
    allow(Settings.omniauth.github).to receive_messages(key: nil, secret: nil)
  end

  def save(kind, **values)
    patch application_settings_external_login_path(kind),
          params: { connection: { enabled: '1', client_id: '', client_secret: '' }.merge(values) }
  end

  it 'is for administrators only' do
    sign_in create(:user)

    save('github', client_id: 'id', client_secret: 'secret')

    expect(AuthConnection.count).to eq(0)
  end

  it 'saves a connection and never shows the secret again' do
    sign_in admin
    save('github', client_id: 'id', client_secret: 'very-secret')
    expect(AuthConnection.for('github')).to have_attributes(client_id: 'id', client_secret: 'very-secret', enabled: true)

    get edit_application_settings_external_login_path('github')
    expect(response.body).not_to include('very-secret')
    expect(response.body).to include('/users/auth/github/callback')
  end

  it 'keeps the saved secret when the field is left empty' do
    sign_in admin
    save('github', client_id: 'id', client_secret: 'secret')

    save('github', client_id: 'id', enabled: '0')

    expect(AuthConnection.for('github')).to have_attributes(client_secret: 'secret', enabled: false)
  end

  it 'goes back to the environment variables when the ID is cleared' do
    allow(Settings.omniauth.github).to receive_messages(key: 'env-id', secret: 'env-secret')
    sign_in admin
    save('github', client_id: 'id', client_secret: 'secret')

    save('github')

    expect(AuthConnection.for('github')).to have_attributes(source: :environment, client_secret: nil)
  end

  it 'refuses a half of the pair' do
    sign_in admin

    save('github', client_id: 'id')
    expect(response).to have_http_status(:unprocessable_content)
    save('github', client_secret: 'secret')
    expect(response).to have_http_status(:unprocessable_content)

    expect(AuthConnection.count).to eq(0)
  end

  it 'lists the methods and rejects unknown ones' do
    sign_in admin

    get application_settings_external_logins_path
    expect(response.body).to include('GitHub', 'Google')

    get edit_application_settings_external_login_path('facebook')
    expect(response).to have_http_status(:not_found)
  end

  it 'uses the URL of this site for the callback' do
    sign_in admin
    patch application_settings_site_url_path, params: { site_url: 'https://backlogs.example.com/' }
    save('github', client_id: 'id', client_secret: 'secret')

    post '/users/auth/github'

    query = Rack::Utils.parse_query(URI.parse(response.headers['Location']).query)
    expect(query['redirect_uri']).to eq('https://backlogs.example.com/users/auth/github/callback')
  end

  it 'refuses a site URL with a path' do
    sign_in admin

    patch application_settings_site_url_path, params: { site_url: 'https://example.com/rebacklogs' }

    expect(Setting.site_url).to eq('')
  end
end
