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
      else
        strategy.options[:client_id] = values[:client_id]
        strategy.options[:client_secret] = values[:client_secret]
      end
    end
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
