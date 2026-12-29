require 'rails_helper'

# 外部ログインの設定を、要求のたびに読む
RSpec.describe 'External login connections', type: :request do
  before { Rails.application.reload_routes_unless_loaded }

  def authorize_params(provider)
    post "/users/auth/#{provider}"
    Rack::Utils.parse_query(URI.parse(response.headers['Location'].to_s).query.to_s)
  end

  def env_settings(key, secret)
    allow(Settings.omniauth.github).to receive_messages(key: key, secret: secret)
  end

  before { env_settings(nil, nil) }

  it 'shows no button and sends nobody out when nothing is configured' do
    get new_user_session_path
    expect(response.body).not_to include('/users/auth/github')

    post '/users/auth/github'
    expect(response.headers['Location'].to_s).not_to include('github.com')
  end

  it 'uses the saved values, and a change applies to the next request' do
    connection = AuthConnection.create!(kind: 'github', client_id: 'id-A', client_secret: 'secret-A')
    expect(authorize_params('github')).to include('client_id' => 'id-A', 'scope' => 'user:email')

    connection.update!(client_id: 'id-B')
    expect(authorize_params('github')).to include('client_id' => 'id-B')

    get new_user_session_path
    expect(response.body).to include('/users/auth/github')
  end

  it 'falls back to the environment variables, and saved values take over' do
    env_settings('env-id', 'env-secret')
    expect(authorize_params('github')).to include('client_id' => 'env-id')

    AuthConnection.create!(kind: 'github', client_id: 'db-id', client_secret: 'db-secret')
    expect(authorize_params('github')).to include('client_id' => 'db-id')
  end

  it 'can be turned off even when the environment variables are set' do
    env_settings('env-id', 'env-secret')
    AuthConnection.create!(kind: 'github', enabled: false)

    post '/users/auth/github'

    expect(response.headers['Location'].to_s).not_to include('github.com')
  end

  it 'does not keep the secret in clear text' do
    AuthConnection.create!(kind: 'github', client_id: 'id-A', client_secret: 'very-secret')

    stored = ActiveRecord::Base.connection.select_value('SELECT client_secret FROM auth_connections')

    expect(stored).not_to include('very-secret')
    expect(AuthConnection.for('github').client_secret).to eq('very-secret')
  end

  it 'asks for the secret again after moving to another SECRET_KEY_BASE' do
    connection = AuthConnection.create!(kind: 'github', client_id: 'id', client_secret: 'secret')
    other = ActiveRecord::Encryption::Encryptor.new.encrypt('secret', key_provider: ActiveRecord::Encryption::DerivedSecretKeyProvider.new('another'))
    AuthConnection.connection.execute("UPDATE auth_connections SET client_secret = #{AuthConnection.connection.quote(other)}")

    get new_user_session_path
    expect(response).to have_http_status(:ok)

    connection = AuthConnection.for('github')
    expect(connection.status).to eq(:unset)
    connection.apply(enabled: '1', client_id: 'id', client_secret: 'new-secret')
    connection.save!
    expect(AuthConnection.for('github').client_secret).to eq('new-secret')
  end
end
