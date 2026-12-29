# 新しい人の扱い。ログインの方法ごとに決める
# 環境変数で決めると固定になり、管理画面では変えられない
module NewUserPolicy
  # 自動で作る / 承認待ちにする / 作らない(招待リンクからは入れる)
  VALUES = %w[create approval none].freeze
  # 方法と、環境変数の名前の末尾
  METHODS = {
    'local' => 'LOCAL', 'oidc' => 'OIDC', 'saml' => 'SAML', 'github' => 'GITHUB', 'google_oauth2' => 'GOOGLE'
  }.freeze
  PREFIX = 'REBACKLOGS_NEW_USER_POLICY_'.freeze

  class InvalidEnvironment < StandardError; end

  def self.environment_key(method)
    "#{PREFIX}#{METHODS.fetch(method.to_s)}"
  end

  # 環境変数で固定した値。指定がなければ nil。空は指定なしとして扱う
  def self.fixed(method)
    ENV[environment_key(method)].presence
  end

  # ローカル認証の扱い。指定がなければ、だれでも登録できる
  def self.local
    fixed('local') || Setting.local_new_user_policy.presence || 'create'
  end

  # 書き間違いを黙って無視すると、閉じたつもりで開いたままになるので、起動を止める
  def self.check_environment!(env = ENV)
    names = METHODS.values.map { |suffix| "#{PREFIX}#{suffix}" }
    env.to_h.each do |name, value|
      next unless name.start_with?(PREFIX)

      raise InvalidEnvironment, "#{name} is not a known variable. Use one of: #{names.join(', ')}" unless names.include?(name)
      next if value.blank? || VALUES.include?(value)

      raise InvalidEnvironment, "#{name}=#{value.inspect} is not valid. Use one of: #{VALUES.join(', ')}"
    end
  end
end
