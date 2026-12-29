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
      # 値がないときも nil を入れる。options は要求をまたいで残る
      strategy.options[:client_id] = values[:client_id]
      strategy.options[:client_secret] = values[:client_secret]
    end
  end
end
