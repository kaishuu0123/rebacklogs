# 外部ログインの接続。種類ごとに 1 つ
# == Schema Information
#
# Table name: auth_connections
#
#  id              :bigint           not null, primary key
#  client_secret   :text
#  enabled         :boolean          default(TRUE), not null
#  kind            :string           not null
#  link_by_email   :boolean          default(FALSE), not null
#  new_user_policy :string
#  created_at      :datetime         not null
#  updated_at      :datetime         not null
#  client_id       :string
#
# Indexes
#
#  index_auth_connections_on_kind  (kind) UNIQUE
#
class AuthConnection < ApplicationRecord
  KINDS = %w[github google_oauth2].freeze
  NAMES = { 'github' => 'GitHub', 'google_oauth2' => 'Google' }.freeze
  # 環境変数の値を使うときの、変数の名前
  ENVIRONMENT_KEYS = {
    'github' => %w[GITHUB_OAUTH_KEY GITHUB_OAUTH_SECRET],
    'google_oauth2' => %w[GOOGLE_OAUTH_KEY GOOGLE_OAUTH_SECRET]
  }.freeze

  # 初めて来た人の扱い。自動で作る / 承認待ちにする / 作らない
  NEW_USER_POLICIES = %w[create approval none].freeze

  encrypts :client_secret

  validates :kind, inclusion: { in: KINDS }, uniqueness: true
  validates :new_user_policy, inclusion: { in: NEW_USER_POLICIES }, allow_nil: true
  validate :credentials_come_in_pairs

  # その種類の接続。まだ保存していなければ、空の 1 行
  def self.for(kind)
    find_or_initialize_by(kind: kind.to_s)
  end

  def self.available
    KINDS.map { |kind| self.for(kind) }.select(&:available?)
  end

  def name
    NAMES.fetch(kind)
  end

  def to_param
    kind
  end

  # :active(使える) / :disabled(切ってある) / :unset(値がない)
  def status
    return :unset if credentials.values.any?(&:blank?)

    enabled? ? :active : :disabled
  end

  # 環境変数だけで使っている接続は、これまでどおりアカウントを作る
  def policy
    new_user_policy || (source == :environment ? 'create' : 'none')
  end

  # 管理画面の入力を反映する。ID を空にすると環境変数の値に戻り、
  # シークレットを空のままにすると、保存した値を残す
  def apply(input)
    self.enabled = input[:enabled] == '1'
    id = input[:client_id].to_s.strip.presence
    secret = input[:client_secret].to_s.strip.presence

    self.client_secret = secret if secret || id.nil?
    self.client_id = id
    self.new_user_policy = input[:new_user_policy] if input.key?(:new_user_policy)
    self.link_by_email = input[:link_by_email] == '1' if input.key?(:link_by_email)
  end

  # ログイン画面に出して、使える状態か
  def available?
    enabled? && credentials.values.all?(&:present?)
  end

  # いま効いている値の出どころ。管理画面に値がなければ、環境変数の値を使う
  def source
    return :database if client_id.present?

    :environment if environment[:client_id].present?
  end

  # ID と秘密の値は、必ず同じ出どころから組で取る
  def credentials
    return { client_id: client_id, client_secret: client_secret } if source == :database

    environment
  end

  private

  def credentials_come_in_pairs
    errors.add(:base, I18n.t('auth_connections.errors.secret_missing')) if client_id.present? && client_secret.blank?
    errors.add(:base, I18n.t('auth_connections.errors.id_missing')) if client_id.blank? && client_secret.present?
  end

  def environment
    settings = Settings.omniauth&.public_send(kind)
    { client_id: settings&.key.presence, client_secret: settings&.secret.presence }
  end
end
