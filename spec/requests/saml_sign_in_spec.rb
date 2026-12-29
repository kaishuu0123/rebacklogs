require 'rails_helper'

# SAML で端から端まで。IdP の応答はこちらで作って署名し、受け取る側は本物を通す
RSpec.describe 'Signing in through SAML', type: :request do
  let(:idp_key) { OpenSSL::PKey::RSA.new(2048) }
  let(:idp_certificate) { certificate_for(idp_key) }
  let(:signing_key) { idp_key }
  let(:signing_certificate) { idp_certificate }
  let(:attributes) { { 'email' => ['taro@example.com'], 'name' => ['taro'], 'groups' => %w[staff dev] } }
  let(:acs_url) { 'https://www.example.com/users/auth/saml/callback' }
  let!(:connection) do
    AuthConnection.create!(kind: 'saml', idp_sso_url: 'https://idp.example.com/sso', idp_entity_id: 'https://idp.example.com',
                           idp_cert: idp_certificate.to_pem, new_user_policy: 'create',
                           trust_unverified_email: true)
  end

  # 本番と同じく、CSRF の確認を入れる
  around do |example|
    ActionController::Base.allow_forgery_protection = true
    OmniAuth.config.request_validation_phase, original = nil, OmniAuth.config.request_validation_phase
    example.run
  ensure
    OmniAuth.config.request_validation_phase = original
    ActionController::Base.allow_forgery_protection = false
  end

  before do
    Rails.application.reload_routes_unless_loaded
    https!
  end

  def certificate_for(key)
    certificate = OpenSSL::X509::Certificate.new
    certificate.subject = certificate.issuer = OpenSSL::X509::Name.parse('/CN=idp')
    certificate.public_key = key.public_key
    certificate.serial = 1
    certificate.not_before = 1.day.ago
    certificate.not_after = 1.year.from_now
    certificate.sign(key, 'SHA256')
  end

  # 要求を出して、その番号を取り出す
  def start(query = '')
    post "/users/auth/saml#{query}"
    location = URI.parse(response.headers['Location'])
    request = Rack::Utils.parse_query(location.query)['SAMLRequest']
    xml = Zlib::Inflate.new(-Zlib::MAX_WBITS).inflate(Base64.decode64(request))
    REXML::Document.new(xml).root.attributes['ID']
  end

  def saml_response(in_response_to, audience: 'https://www.example.com/users/auth/saml/metadata')
    now = Time.now.utc
    past = (now - 60).iso8601
    future = (now + 300).iso8601
    reply_to = in_response_to && %( InResponseTo="#{in_response_to}")
    values = attributes.map do |name, list|
      items = list.map { |value| "<saml:AttributeValue>#{value}</saml:AttributeValue>" }.join
      %(<saml:Attribute Name="#{name}">#{items}</saml:Attribute>)
    end.join

    assertion = <<~XML.gsub(/>\s+</, '><').strip
      <saml:Assertion xmlns:samlp="urn:oasis:names:tc:SAML:2.0:protocol" xmlns:saml="urn:oasis:names:tc:SAML:2.0:assertion" ID="_#{SecureRandom.hex}" Version="2.0" IssueInstant="#{now.iso8601}">
        <saml:Issuer>https://idp.example.com</saml:Issuer>
        <saml:Subject>
          <saml:NameID Format="urn:oasis:names:tc:SAML:2.0:nameid-format:persistent">u1</saml:NameID>
          <saml:SubjectConfirmation Method="urn:oasis:names:tc:SAML:2.0:cm:bearer">
            <saml:SubjectConfirmationData#{reply_to} NotOnOrAfter="#{future}" Recipient="#{acs_url}"/>
          </saml:SubjectConfirmation>
        </saml:Subject>
        <saml:Conditions NotBefore="#{past}" NotOnOrAfter="#{future}">
          <saml:AudienceRestriction><saml:Audience>#{audience}</saml:Audience></saml:AudienceRestriction>
        </saml:Conditions>
        <saml:AuthnStatement AuthnInstant="#{now.iso8601}">
          <saml:AuthnContext><saml:AuthnContextClassRef>urn:oasis:names:tc:SAML:2.0:ac:classes:Password</saml:AuthnContextClassRef></saml:AuthnContext>
        </saml:AuthnStatement>
        <saml:AttributeStatement>#{values}</saml:AttributeStatement>
      </saml:Assertion>
    XML
    document = XMLSecurity::Document.new(assertion)
    document.sign_document(signing_key, signing_certificate, XMLSecurity::Document::RSA_SHA256, XMLSecurity::Document::SHA256)

    Base64.strict_encode64(<<~XML.strip)
      <samlp:Response xmlns:samlp="urn:oasis:names:tc:SAML:2.0:protocol" xmlns:saml="urn:oasis:names:tc:SAML:2.0:assertion" ID="_#{SecureRandom.hex}" Version="2.0" IssueInstant="#{now.iso8601}" Destination="#{acs_url}"#{reply_to}><saml:Issuer>https://idp.example.com</saml:Issuer><samlp:Status><samlp:StatusCode Value="urn:oasis:names:tc:SAML:2.0:status:Success"/></samlp:Status>#{document.root}</samlp:Response>
    XML
  end

  def answer(saml, **params)
    post '/users/auth/saml/callback', params: { SAMLResponse: saml, **params }
  end

  def signed_in?
    get edit_user_registration_path
    response.ok?
  end

  it 'signs the person in' do
    answer(saml_response(start))

    expect(response).to redirect_to(root_path)
    expect(SocialProfile.last).to have_attributes(provider: 'saml', uid: 'https://idp.example.com|u1')
    expect(signed_in?).to be(true)
  end

  describe 'the username' do
    let(:attributes) do
      { 'email' => ['hanako@example.com'], 'name' => ['山田 花子'], 'uid' => ['hyamada@corp.example.com'], 'staffId' => ['s001'] }
    end

    it 'comes from a common attribute, without the part after the @' do
      answer(saml_response(start))

      expect(User.last.username).to eq('hyamada')
    end

    it 'comes from the chosen attribute' do
      connection.update!(username_attribute: 'staffId')

      answer(saml_response(start))

      expect(User.last.username).to eq('s001')
    end

    it 'falls back when the chosen attribute is not sent' do
      connection.update!(username_attribute: 'missing')

      answer(saml_response(start))

      expect(User.last.username).to eq('hanako')
    end
  end

  it 'asks for the email unless the administrator trusts the provider' do
    connection.update!(trust_unverified_email: false, link_by_email: true)
    existing = create(:user, email: 'taro@example.com')

    answer(saml_response(start))

    expect(SocialProfile.last.user).not_to eq(existing)
    expect(response).to redirect_to(finish_signup_path(SocialProfile.last.user, provider: 'saml'))
  end

  it 'refuses the same response twice' do
    saml = saml_response(start)
    answer(saml)
    sign_out :user

    answer(saml)

    expect(signed_in?).to be(false)
  end

  it 'refuses a response nobody asked for' do
    start

    answer(saml_response(nil))
    answer(saml_response('_made-up'))

    expect(User.count).to eq(0)
  end

  it 'refuses a response brought by another browser' do
    saml = saml_response(start)
    cookies.delete(OmniauthSaml::COOKIE)

    answer(saml)

    expect(User.count).to eq(0)
  end

  it 'refuses a response meant for another service' do
    answer(saml_response(start, audience: 'https://other.example.com'))

    expect(User.count).to eq(0)
  end

  context 'with a response signed by somebody else' do
    let(:signing_key) { OpenSSL::PKey::RSA.new(2048) }
    let(:signing_certificate) { certificate_for(signing_key) }

    it 'refuses it' do
      answer(saml_response(start))

      expect(User.count).to eq(0)
    end
  end

  it 'links by email when the administrator trusts the provider' do
    existing = create(:user, email: 'taro@example.com')
    connection.update!(link_by_email: true)

    answer(saml_response(start))

    expect(SocialProfile.last.user).to eq(existing)
  end

  it 'limits who can sign in by any value of an attribute' do
    connection.update!(claim_name: 'groups', claim_value: 'dev')
    answer(saml_response(start))
    expect(signed_in?).to be(true)

    sign_out :user
    connection.update!(claim_value: 'admins')
    answer(saml_response(start))
    expect(signed_in?).to be(false)
  end

  it 'carries an invitation through the provider' do
    connection.update!(new_user_policy: 'none')
    invitation = Invitation.issue!(days: 7, created_by: create(:admin_user))

    id = start("?RelayState=#{invitation.token}")
    expect(response.headers['Location']).to include("RelayState=#{invitation.token}")
    answer(saml_response(id), RelayState: invitation.token)

    expect(invitation.reload.used_at).to be_present
  end

  it 'gives the metadata to register, even before it is set up' do
    AuthConnection.delete_all

    get '/users/auth/saml/metadata'

    expect(response.body).to include('https://www.example.com/users/auth/saml/metadata', acs_url)
  end

  describe 'reading the metadata of the provider' do
    let(:metadata) do
      body = idp_certificate.to_pem.gsub(/-----[A-Z ]+-----|\s/, '')
      <<~XML
        <md:EntityDescriptor xmlns:md="urn:oasis:names:tc:SAML:2.0:metadata" xmlns:ds="http://www.w3.org/2000/09/xmldsig#" entityID="https://idp.example.com">
          <md:IDPSSODescriptor protocolSupportEnumeration="urn:oasis:names:tc:SAML:2.0:protocol">
            <md:KeyDescriptor use="signing"><ds:KeyInfo><ds:X509Data><ds:X509Certificate>#{body}</ds:X509Certificate></ds:X509Data></ds:KeyInfo></md:KeyDescriptor>
            <md:SingleSignOnService Binding="urn:oasis:names:tc:SAML:2.0:bindings:HTTP-Redirect" Location="https://idp.example.com/from-metadata"/>
          </md:IDPSSODescriptor>
        </md:EntityDescriptor>
      XML
    end

    before do
      allow(SamlMetadata).to receive(:fetch).and_return(metadata)
      OmniAuth.config.request_validation_phase = nil
      ActionController::Base.allow_forgery_protection = false
      sign_in create(:admin_user)
    end

    it 'fills in the fields' do
      post application_settings_external_login_metadata_path, params: { url: 'https://idp.example.com/metadata' }, as: :json

      expect(response.parsed_body['values']).to include('idp_sso_url' => 'https://idp.example.com/from-metadata')
      expect(response.parsed_body['expires']).to be_present
    end

    it 'reads it again on save' do
      patch application_settings_external_login_path('saml'),
            params: { connection: { enabled: '1', idp_metadata_url: 'https://idp.example.com/metadata' } }

      expect(AuthConnection.for('saml')).to have_attributes(idp_sso_url: 'https://idp.example.com/from-metadata')
    end

    it 'does not save when it cannot be read' do
      allow(SamlMetadata).to receive(:fetch).and_return('<nope/>')

      patch application_settings_external_login_path('saml'),
            params: { connection: { enabled: '1', idp_metadata_url: 'https://idp.example.com/metadata' } }

      expect(response).to have_http_status(:unprocessable_content)
    end

    it 'shows the settings screen' do
      get edit_application_settings_external_login_path('saml')

      expect(response.body).to include('users/auth/saml/callback', 'BEGIN CERTIFICATE')
    end
  end

  describe 'signing our requests' do
    before do
      connection.generate_certificate
      connection.update!(sign_requests: '1')
    end

    it 'signs them with the key we created' do
      post '/users/auth/saml'

      query = URI.parse(response.headers['Location']).query
      signed, signature = query.split('&Signature=')
      key = connection.sp_certificate_object.public_key
      expect(key.verify('SHA256', Base64.decode64(CGI.unescape(signature)), signed)).to be(true)
    end

    it 'puts the certificate, never the key, in the metadata' do
      get '/users/auth/saml/metadata'

      body = connection.sp_certificate.gsub(/-----[A-Z ]+-----|\s/, '')
      expect(response.body.gsub(/\s/, '')).to include(body)
      expect(response.body).not_to include('PRIVATE KEY')
    end

    it 'lets an administrator download and replace the certificate' do
      OmniAuth.config.request_validation_phase = nil
      ActionController::Base.allow_forgery_protection = false
      sign_in create(:admin_user)

      get application_settings_external_login_certificate_path
      expect(response.body).to eq(connection.sp_certificate)

      post application_settings_external_login_certificate_path, params: { years: '1' }
      certificate = AuthConnection.for('saml').sp_certificate_object
      expect(certificate.not_after).to be_within(2.days).of(1.year.from_now)
    end

    it 'does not keep the key in clear text' do
      stored = ActiveRecord::Base.connection.select_value("SELECT sp_private_key FROM auth_connections WHERE kind = 'saml'")

      expect(stored).not_to include('PRIVATE KEY')
    end
  end

  it 'creates the key when signing is turned on' do
    OmniAuth.config.request_validation_phase = nil
    ActionController::Base.allow_forgery_protection = false
    sign_in create(:admin_user)

    patch application_settings_external_login_path('saml'),
          params: { connection: { enabled: '1', sign_requests: '1', idp_sso_url: connection.idp_sso_url, idp_cert: connection.idp_cert } }

    expect(AuthConnection.for('saml').sp_private_key).to include('PRIVATE KEY')
  end

  it 'reads https URLs only' do
    expect { SamlMetadata.load('http://idp.example.com/metadata') }.to raise_error(SamlMetadata::Unreadable)
  end
end
