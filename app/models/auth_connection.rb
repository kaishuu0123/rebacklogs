# 外部ログインの接続。種類ごとに 1 つ
# == Schema Information
#
# Table name: auth_connections
#
#  id                     :bigint           not null, primary key
#  client_secret          :text
#  enabled                :boolean          default(TRUE), not null
#  kind                   :string           not null
#  link_by_email          :boolean          default(FALSE), not null
#  new_user_policy        :string
#  settings               :jsonb            not null
#  trust_unverified_email :boolean          default(FALSE), not null
#  created_at             :datetime         not null
#  updated_at             :datetime         not null
#  client_id              :string
#
# Indexes
#
#  index_auth_connections_on_kind  (kind) UNIQUE
#
class AuthConnection < ApplicationRecord
  KINDS = %w[oidc saml github google_oauth2].freeze
  NAMES = { 'oidc' => 'OpenID Connect', 'saml' => 'SAML', 'github' => 'GitHub', 'google_oauth2' => 'Google' }.freeze
  # ログイン画面のボタンで使う短い名前
  SHORT_NAMES = NAMES.merge('oidc' => 'OIDC').freeze
  # メールの確認を IdP の応答で判断する種類。ほかは、確認できたメールしか返さない
  EMAIL_UNCONFIRMED_KINDS = %w[oidc saml].freeze
  # 会社の IdP につなぐ種類。ボタンの名前と、ログインできる人の条件を決められる
  IDP_KINDS = %w[oidc saml].freeze
  # 属性の名前を決めていないときに、順に探す
  EMAIL_ATTRIBUTES = %w[
    email mail http://schemas.xmlsoap.org/ws/2005/05/identity/claims/emailaddress urn:oid:0.9.2342.19200300.100.1.3
  ].freeze
  NAME_ATTRIBUTES = %w[
    name displayName http://schemas.microsoft.com/identity/claims/displayname urn:oid:2.16.840.1.113730.3.1.241
  ].freeze
  DEFAULT_SCOPE = 'openid email profile'.freeze
  # 環境変数の値を使うときの、変数の名前
  ENVIRONMENT_KEYS = {
    'github' => %w[GITHUB_OAUTH_KEY GITHUB_OAUTH_SECRET],
    'google_oauth2' => %w[GOOGLE_OAUTH_KEY GOOGLE_OAUTH_SECRET]
  }.freeze

  # 初めて来た人の扱い。自動で作る / 承認待ちにする / 作らない
  NEW_USER_POLICIES = %w[create approval none].freeze

  encrypts :client_secret

  SETTINGS = %i[
    issuer scope button_label claim_name claim_value
    idp_metadata_url idp_sso_url idp_cert idp_entity_id email_attribute name_attribute
  ].freeze
  store_accessor :settings, *SETTINGS

  validates :kind, inclusion: { in: KINDS }, uniqueness: true
  validates :new_user_policy, inclusion: { in: NEW_USER_POLICIES }, allow_nil: true
  validate :credentials_come_in_pairs
  validate :issuer_is_https
  validate :claim_comes_in_pairs
  validate :saml_values_are_readable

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

  def short_name
    SHORT_NAMES.fetch(kind)
  end

  def oidc?
    kind == 'oidc'
  end

  def saml?
    kind == 'saml'
  end

  def idp?
    IDP_KINDS.include?(kind)
  end

  # IdP の中でだけ重ならない番号の前に付けて、別の IdP の人と混ざらないようにする
  def identity_namespace
    return issuer if oidc?

    idp_entity_id.presence || idp_sso_url if saml?
  end

  def idp_certificates
    idp_cert.to_s.scan(/-----BEGIN CERTIFICATE-----.+?-----END CERTIFICATE-----/m)
  end

  # いちばん長く使える証明書の期限
  def idp_cert_expires_at
    idp_certificates.map { |pem| OpenSSL::X509::Certificate.new(pem).not_after }.max
  rescue OpenSSL::X509::CertificateError
    nil
  end

  def email_unconfirmed?
    EMAIL_UNCONFIRMED_KINDS.include?(kind)
  end

  def scopes
    (%w[openid] | (scope.presence || DEFAULT_SCOPE).split).map(&:to_sym)
  end

  # ログインできる人を絞っているときは、その項目の値を持つ人だけを通す
  def admits?(claims)
    return true if claim_name.blank?

    # SAML の属性は、[] だと最初の 1 つしか返さない
    values = claims.respond_to?(:multi) ? claims.multi(claim_name) : claims[claim_name]
    Array(values).map(&:to_s).include?(claim_value)
  end

  def to_param
    kind
  end

  # :active(使える) / :disabled(切ってある) / :unset(値がない)
  def status
    return :unset unless configured?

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
    self.trust_unverified_email = input[:trust_unverified_email] == '1' if input.key?(:trust_unverified_email)
    SETTINGS.each { |key| public_send("#{key}=", input[key].to_s.strip.presence) if input.key?(key) }
  end

  # ログイン画面に出して、使える状態か
  def available?
    enabled? && configured?
  end

  # いま効いている値の出どころ。管理画面に値がなければ、環境変数の値を使う
  def source
    return :database if client_id.present? || (saml? && idp_sso_url.present?)

    :environment if environment[:client_id].present?
  end

  # ID と秘密の値は、必ず同じ出どころから組で取る
  def credentials
    return { client_id: client_id, client_secret: client_secret } if source == :database

    environment
  end

  private

  # 使うのに必要な値がそろっているか
  def configured?
    return idp_sso_url.present? && idp_certificates.any? if saml?

    credentials.values.all?(&:present?) && (!oidc? || issuer.present?)
  end

  # 発行元の設定は https でしか取りに行けない
  def issuer_is_https
    return if issuer.blank?

    uri = URI.parse(issuer)
    return if uri.is_a?(URI::HTTPS) && uri.host.present?

    errors.add(:base, I18n.t('auth_connections.errors.issuer'))
  rescue URI::InvalidURIError
    errors.add(:base, I18n.t('auth_connections.errors.issuer'))
  end

  def saml_values_are_readable
    return unless saml?

    errors.add(:base, I18n.t('auth_connections.errors.sso_url')) if idp_sso_url.present? && !idp_sso_url.match?(%r{\Ahttps://[^\s]+\z})
    return if idp_cert.blank?

    errors.add(:base, I18n.t('auth_connections.errors.certificate')) unless idp_cert_expires_at
  end

  def claim_comes_in_pairs
    errors.add(:base, I18n.t('auth_connections.errors.claim')) if claim_name.present? != claim_value.present?
  end

  def credentials_come_in_pairs
    errors.add(:base, I18n.t('auth_connections.errors.secret_missing')) if client_id.present? && client_secret.blank?
    errors.add(:base, I18n.t('auth_connections.errors.id_missing')) if client_id.blank? && client_secret.present?
  end

  def environment
    settings = Settings.omniauth&.[](kind)
    { client_id: settings&.key.presence, client_secret: settings&.secret.presence }
  end
end
