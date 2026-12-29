# 管理画面で入れる秘密の値は、暗号化して DB に持つ。鍵は SECRET_KEY_BASE から作る。
# SECRET_KEY_BASE を変えると、入れた秘密の値は読めなくなる(入れ直す)
Rails.application.config.after_initialize do
  generator = ActiveSupport::KeyGenerator.new(Rails.application.secret_key_base, iterations: 1000, hash_digest_class: OpenSSL::Digest::SHA256)
  derive = ->(purpose) { generator.generate_key("active_record_encryption/#{purpose}", 32) }

  ActiveRecord::Encryption.configure(
    primary_key: derive.call('primary'),
    deterministic_key: derive.call('deterministic'),
    key_derivation_salt: derive.call('salt')
  )
end
