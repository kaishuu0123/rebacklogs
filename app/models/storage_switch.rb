# 管理画面で置き場所を変えたら、再起動せずに切り替える。
# 各プロセスが、要求やジョブの始めに設定のバージョンを見て、変わっていたら作り直す
module StorageSwitch
  LOCK = Mutex.new
  @version = []

  class << self
    # 作り直しに失敗したときの理由。管理画面に出す
    attr_reader :error

    def ensure_current!
      version = StorageService.order(:id).pluck(:id, :updated_at, :current)
      return if version == @version

      LOCK.synchronize do
        next if version == @version

        apply
        @version = version
      end
    rescue ActiveRecord::ActiveRecordError => e
      # マイグレーションの前や、DB がまだないとき
      Rails.logger.debug { "StorageSwitch: #{e.message}" }
    end

    private

    def base_configurations
      @base_configurations ||= ActiveSupport::ConfigurationFile.parse(Rails.root.join('config/storage.yml')).deep_symbolize_keys
    end

    # 新しいほうを作り終えてから差し替える。作れなければ、前のまま
    def apply
      rows = StorageService.order(:id).to_a
      configurations = base_configurations.dup
      rows.reject(&:disk?).each do |row|
        configurations[row.name.to_sym] = row.service_config
      rescue ActiveRecord::Encryption::Errors::Base, JSON::ParserError => e
        Rails.logger.error("StorageSwitch: cannot read #{row.name}: #{e.class}")
      end

      current = rows.find(&:current)&.name || StorageService.default_name
      # 読み込みで既定の保存先が入るので、差し替える前に読み込んでおく
      blob = ActiveStorage::Blob
      registry = ActiveStorage::Service::Registry.new(configurations)
      service = registry.fetch(current)
      blob.services = registry
      blob.service = service
      @error = nil
    rescue StandardError => e
      @error = e.message.truncate(300)
      Rails.logger.error("StorageSwitch: #{e.class}: #{e.message}")
    end
  end
end
