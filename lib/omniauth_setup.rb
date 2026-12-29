# OmniAuth の setup フェーズ。要求のたびに接続の値を読むので、保存すればすぐに切り替わる
module OmniauthSetup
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
