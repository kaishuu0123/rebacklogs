# OmniAuth の setup フェーズ。要求のたびに接続の値を読むので、保存すればすぐに切り替わる
module OmniauthSetup
  # IdP に渡す URL の頭の部分
  def self.full_host(env)
    Setting.site_url.presence || Rack::Request.new(env).base_url
  end

  def self.call(kind)
    lambda do |env|
      connection = AuthConnection.for(kind)
      values = connection.available? ? connection.credentials : {}
      strategy = env['omniauth.strategy']
      # options は要求をまたいで共有されるので、この要求の分を作ってから書き換える
      strategy.instance_variable_set(:@options, strategy.options.dup)

      if connection.oidc?
        openid_connect(strategy, connection, values, env)
      elsif connection.saml?
        saml(strategy, connection, env)
      else
        strategy.options[:client_id] = values[:client_id]
        strategy.options[:client_secret] = values[:client_secret]
      end
    end
  end

  def self.saml(strategy, connection, env)
    options = strategy.options
    base = "#{full_host(env)}#{env['SCRIPT_NAME']}/users/auth/saml"
    # こちらの値は、接続を作る前でも出す(IdP に登録するのに要る)
    options[:sp_entity_id] = "#{base}/metadata"
    options[:assertion_consumer_service_url] = "#{base}/callback"

    ready = connection.available?
    certificates = ready ? connection.idp_certificates : []
    options[:idp_sso_service_url] = (connection.idp_sso_url if ready)
    options[:idp_entity_id] = (connection.idp_entity_id.presence if ready)
    options[:idp_cert] = (certificates.first if certificates.one?)
    options[:idp_cert_multi] = ({ signing: certificates, encryption: [] } if certificates.size > 1)
    options[:slo_enabled] = false
    options[:attribute_statements] = {
      email: connection.email_attribute.present? ? [connection.email_attribute] : AuthConnection::EMAIL_ATTRIBUTES,
      name: connection.name_attribute.present? ? [connection.name_attribute] : AuthConnection::NAME_ATTRIBUTES
    }
    sign = connection.sign_requests? && connection.sp_private_key.present?
    options[:certificate] = (connection.sp_certificate if sign)
    options[:private_key] = (connection.sp_private_key if sign)
    # ライブラリの初期値は SHA1 と、audience がなくても通す設定
    options[:security] = OneLogin::RubySaml::Settings::DEFAULTS[:security].merge(
      strict_audience_validation: true,
      authn_requests_signed: sign,
      digest_method: XMLSecurity::Document::SHA256,
      signature_method: XMLSecurity::Document::RSA_SHA256
    )
  end

  def self.openid_connect(strategy, connection, values, env)
    options = strategy.options
    # 使えないときは、発行元を空でない無効な値にする。空だと戦略が別の方法で探しに行く
    options[:issuer] = values.any? ? connection.issuer : 'unavailable:'
    options[:scope] = connection.scopes
    options[:client_options][:identifier] = values[:client_id]
    options[:client_options][:secret] = values[:client_secret]
    options[:client_options][:redirect_uri] =
      "#{full_host(env)}#{env['SCRIPT_NAME']}/users/auth/oidc/callback"
  end
end
