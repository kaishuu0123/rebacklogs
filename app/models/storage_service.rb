# 添付ファイルとアイコンの置き場所。管理画面で選ぶ。
# ファイルは、置いたときの名前(service_name)を覚えているので、一度使った置き場所は
# 書き換えず、残す
# == Schema Information
#
# Table name: storage_services
#
#  id         :bigint           not null, primary key
#  config     :jsonb            not null
#  current    :boolean          default(FALSE), not null
#  kind       :string           not null
#  name       :string           not null
#  secret     :text
#  created_at :datetime         not null
#  updated_at :datetime         not null
#
# Indexes
#
#  index_storage_services_on_name  (name) UNIQUE
#
class StorageService < ApplicationRecord
  KINDS = %w[disk s3 gcs].freeze
  SETTINGS = { 'disk' => [], 's3' => %w[bucket region endpoint access_key_id], 'gcs' => %w[bucket project] }.freeze
  # これが変わると、前に置いたファイルは読めなくなる
  LOCATION = { 'disk' => [], 's3' => %w[bucket region endpoint], 'gcs' => %w[bucket project] }.freeze

  encrypts :secret

  validates :kind, inclusion: { in: KINDS }
  validate :values_are_usable

  # 何も選んでいないときの置き場所(config/storage.yml のディスク)
  def self.default_name
    Rails.application.config.active_storage.service.to_s
  end

  def self.current
    find_by(current: true) || new(kind: 'disk', name: default_name)
  end

  # 画面の入力を、保存する先の行にする(保存はしない)
  def self.prepare(kind, input)
    return find_or_initialize_by(kind: 'disk', name: default_name) if kind == 'disk'

    rows = where(kind: kind).order(:id).to_a
    values = SETTINGS.fetch(kind).index_with { |key| input[key].to_s.strip.presence }.compact
    secret = input[:secret].to_s.strip.presence || rows.max_by(&:updated_at)&.secret
    # 鍵の ID を空にしたら、サーバーの役割(IAM)を使う
    secret = nil if kind == 's3' && values['access_key_id'].blank?

    row = rows.find { |candidate| candidate.location == values.slice(*LOCATION.fetch(kind)) }
    row ||= rows.reverse.find { |candidate| !candidate.used? }
    row ||= new(kind: kind, name: "#{kind}_#{rows.size + 1}")
    values['project'] ||= project_of(secret) if kind == 'gcs'
    row.assign_attributes(config: values.compact, secret: secret)
    row
  end

  def self.project_of(secret)
    JSON.parse(secret.to_s)['project_id']
  rescue JSON::ParserError, TypeError
    nil
  end

  def disk?
    kind == 'disk'
  end

  def location
    config.slice(*LOCATION.fetch(kind))
  end

  def used?
    persisted? && ActiveStorage::Blob.exists?(service_name: name)
  end

  # Active Storage に渡す形
  def service_config
    values = config.symbolize_keys
    case kind
    when 's3'
      options = { service: 'S3', bucket: values[:bucket], region: values[:region].presence || 'us-east-1' }
      options.merge!(access_key_id: values[:access_key_id], secret_access_key: secret) if values[:access_key_id].present?
      if values[:endpoint].present?
        # S3 互換のストレージは、新しい形のチェックサムを受け付けないことがある
        options.merge!(endpoint: values[:endpoint], force_path_style: true,
                       request_checksum_calculation: 'when_required', response_checksum_validation: 'when_required')
      end
      options
    when 'gcs'
      options = { service: 'GCS', bucket: values[:bucket], project: values[:project] }.compact
      options[:credentials] = JSON.parse(secret) if secret.present?
      options
    end
  end

  # 小さなファイルを書いて、読んで、消す。できなければ例外
  def test_connection!
    options = service_config
    options.merge!(retry_limit: 0, http_open_timeout: 5, http_read_timeout: 10) if kind == 's3'
    options.merge!(retries: 0, timeout: 10) if kind == 'gcs'
    service = ActiveStorage::Service.configure(name.to_sym, { name.to_sym => options })

    key = "rebacklogs-connection-test-#{SecureRandom.hex(8)}"
    body = 'ok'
    service.upload(key, StringIO.new(body))
    begin
      raise 'read back a different content' unless service.download(key) == body
    ensure
      service.delete(key)
    end
  end

  def activate!
    transaction do
      self.class.where(current: true).where.not(id: id).find_each { |other| other.update!(current: false) }
      self.current = true
      # 中身が同じでも時刻を進めて、ほかのプロセスに作り直させる
      self.updated_at = Time.current
      save!
    end
  end

  private

  def values_are_usable
    return if disk?

    errors.add(:base, I18n.t('storage_services.errors.bucket')) if config['bucket'].blank?
    kind == 's3' ? s3_values_are_usable : gcs_values_are_usable
  end

  def s3_values_are_usable
    errors.add(:base, I18n.t('storage_services.errors.secret')) if config['access_key_id'].present? && secret.blank?
    endpoint = config['endpoint']
    errors.add(:base, I18n.t('storage_services.errors.endpoint')) if endpoint.present? && !endpoint.match?(%r{\Ahttps?://[^\s]+\z})
  end

  # 鍵のファイルはサービスアカウントのものだけ。ほかの種類は、サーバーのファイルや URL を読ませられる
  def gcs_values_are_usable
    return if secret.blank?

    key = JSON.parse(secret)
    errors.add(:base, I18n.t('storage_services.errors.credentials')) unless key.is_a?(Hash) && key['type'] == 'service_account'
  rescue JSON::ParserError
    errors.add(:base, I18n.t('storage_services.errors.credentials'))
  end
end
