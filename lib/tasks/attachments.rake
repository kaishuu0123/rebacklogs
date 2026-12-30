namespace :attachments do
  # ジョブは再起動で消えることがあるので、消し残したファイルを片付ける
  desc 'Delete files that are not used by anything and are older than 2 days'
  task purge_unattached: :environment do
    StorageSwitch.ensure_current!
    result = UnattachedFiles.purge
    puts "Deleted #{result.deleted} unattached file(s)."
    abort "Could not delete #{result.failed} file(s). See the log." if result.failed.positive?
  end
end
