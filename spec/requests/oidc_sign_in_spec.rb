require 'rails_helper'

# OpenID Connect で端から端まで。IdP の HTTP の応答だけを差し替え、署名の確認などは本物を通す
RSpec.describe 'Signing in through OpenID Connect', type: :request do
  let(:issuer) { 'https://idp.example.com' }
  let(:signing_key) { OpenSSL::PKey::RSA.new(2048) }
  let(:jwk) { JSON::JWK.new(signing_key.public_key) }
  let(:claims) { { 'email' => 'taro@example.com', 'email_verified' => true, 'preferred_username' => 'taro' } }
  let(:token_signer) { signing_key }
  let(:idp) { { nonce: nil } }
  let!(:connection) do
    AuthConnection.create!(kind: 'oidc', client_id: 'client', client_secret: 'secret', issuer: issuer,
                           new_user_policy: 'create')
  end

  before do
    Rails.application.reload_routes_unless_loaded
    stubs = idp_stubs
    [OpenIDConnect, SWD, Rack::OAuth2].each do |library|
      allow(library).to receive(:http_client).and_wrap_original do |original, *args, &block|
        original.call(*args, &block).tap { |http| http.builder.adapter :test, stubs }
      end
    end
  end

  def idp_stubs
    json = { 'Content-Type' => 'application/json' }
    Faraday::Adapter::Test::Stubs.new do |stub|
      stub.get('/.well-known/openid-configuration') do
        [200, json, {
          issuer: issuer, authorization_endpoint: "#{issuer}/authorize", token_endpoint: "#{issuer}/token",
          userinfo_endpoint: "#{issuer}/userinfo", jwks_uri: "#{issuer}/jwks", response_types_supported: ['code'],
          subject_types_supported: ['public'], id_token_signing_alg_values_supported: ['RS256']
        }.to_json]
      end
      stub.get('/jwks') { [200, json, { keys: [jwk] }.to_json] }
      stub.post('/token') do
        [200, json, { access_token: 'at', token_type: 'Bearer', id_token: id_token }.to_json]
      end
      stub.get('/userinfo') { [200, json, claims.merge('sub' => 'u1').to_json] }
    end
  end

  def id_token
    token = JSON::JWT.new(claims.merge('iss' => issuer, 'aud' => 'client', 'sub' => 'u1', 'nonce' => idp[:nonce],
                                       'iat' => Time.now.to_i, 'exp' => 5.minutes.from_now.to_i))
    token.kid = jwk['kid']
    token.sign(token_signer, :RS256).to_s
  end

  def sign_in_through_idp
    post '/users/auth/oidc'
    query = Rack::Utils.parse_query(URI.parse(response.headers['Location']).query)
    idp[:nonce] = query['nonce']
    get '/users/auth/oidc/callback', params: { code: 'code', state: query['state'] }
    query
  end

  def signed_in?
    get edit_user_registration_path
    response.ok?
  end

  it 'asks the provider with the saved values, and signs the person in' do
    query = sign_in_through_idp

    expect(query).to include('client_id' => 'client', 'scope' => 'openid email profile',
                             'redirect_uri' => 'http://www.example.com/users/auth/oidc/callback',
                             'code_challenge_method' => 'S256')
    expect(User.last).to have_attributes(email: 'taro@example.com', username: 'taro')
    expect(SocialProfile.last).to have_attributes(provider: 'oidc', uid: "#{issuer}|u1", credentials: '{}')
    expect(signed_in?).to be(true)
  end

  context 'with a username shaped like an email address' do
    let(:claims) { { 'email' => 'taro@example.com', 'email_verified' => true, 'preferred_username' => 'yamada@corp.example.com' } }

    it 'uses the part before the @' do
      sign_in_through_idp

      expect(User.last.username).to eq('yamada')
    end
  end

  context 'with a chosen username claim' do
    let(:claims) { { 'email' => 'taro@example.com', 'email_verified' => true, 'preferred_username' => 'taro', 'login' => 't-yamada' } }

    it 'takes the username from it' do
      connection.update!(username_attribute: 'login')

      sign_in_through_idp

      expect(User.last.username).to eq('t-yamada')
    end
  end

  context 'with a token signed by somebody else' do
    let(:token_signer) { OpenSSL::PKey::RSA.new(2048) }

    it 'lets nobody in' do
      sign_in_through_idp

      expect(User.count).to eq(0)
      expect(signed_in?).to be(false)
    end
  end

  context 'when the provider does not say the email is verified' do
    let(:claims) { { 'email' => 'taro@example.com', 'preferred_username' => 'taro' } }
    let!(:existing) { create(:user, email: 'taro@example.com') }

    before { connection.update!(link_by_email: true) }

    it 'does not link by email' do
      sign_in_through_idp

      expect(SocialProfile.last.user).not_to eq(existing)
    end

    it 'links when the administrator trusts the provider' do
      connection.update!(trust_unverified_email: true)

      sign_in_through_idp

      expect(SocialProfile.last.user).to eq(existing)
    end
  end

  describe 'limited to a claim' do
    let(:claims) { super().merge('groups' => %w[staff dev]) }

    it 'lets a matching person in' do
      connection.update!(claim_name: 'groups', claim_value: 'dev')

      sign_in_through_idp

      expect(signed_in?).to be(true)
    end

    it 'refuses the others, even those already linked' do
      sign_in_through_idp
      delete destroy_user_session_path
      connection.update!(claim_name: 'groups', claim_value: 'admins')

      sign_in_through_idp

      expect(flash[:alert]).to eq(I18n.t('message.external_login_refused'))
      expect(signed_in?).to be(false)
    end
  end

  it 'returns to the sign-in page when the issuer cannot be read' do
    connection.update!(issuer: "#{issuer}/nothing-here")

    post '/users/auth/oidc'
    follow_redirect! while response.redirect?

    expect(response).to have_http_status(:ok)
  end

  it 'sends nobody to the provider while turned off' do
    connection.update!(enabled: false)

    post '/users/auth/oidc'

    expect(response.headers['Location'].to_s).not_to include('idp.example.com')
  end

  it 'shows the button with the chosen label' do
    connection.update!(button_label: '社内アカウントでログイン')

    get new_user_session_path

    expect(response.body).to include('社内アカウントでログイン', '/users/auth/oidc')
  end

  describe 'testing the connection' do
    before { sign_in create(:admin_user) }

    it 'reads the issuer configuration before saving' do
      post application_settings_external_login_test_path, params: { issuer: issuer }, as: :json
      expect(response.parsed_body['ok']).to be(true)

      post application_settings_external_login_test_path, params: { issuer: "#{issuer}/nothing-here" }, as: :json
      expect(response.parsed_body['ok']).to be(false)
    end
  end

  it 'accepts only https issuers and complete claim pairs' do
    connection.issuer = 'http://idp.example.com'
    expect(connection).not_to be_valid

    connection.assign_attributes(issuer: issuer, claim_name: 'groups')
    expect(connection).not_to be_valid
  end
end
