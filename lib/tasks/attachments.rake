namespace :attachments do
  # ジョブは再起動で消えることがあるので、消し残したファイルを片付ける
  desc 'Delete files that are not attached to anything and are older than 2 days'
  task purge_unattached: :environment do
    StorageSwitch.ensure_current!
    count = UnattachedFiles.purge(2.days.ago)
    puts "Deleted #{count} unattached file(s)."
  end
end
