# 添付ファイルの置き場所は管理画面で変えられる。
# 要求とジョブの始めと、コンソールを開いたときに、いまの設定に合わせる
Rails.application.config.after_initialize do
  Rails.application.executor.to_run { StorageSwitch.ensure_current! }
end

Rails.application.console { StorageSwitch.ensure_current! }
