# どこにも付いていないファイルの片付け。
# ジョブは再起動で消えることがあるので、消し残しが出る
module UnattachedFiles
  # before より前に置いたものを消して、消した数を返す
  def self.purge(before)
    count = 0
    ActiveStorage::Blob.unattached.where(created_at: ...before).find_each do |blob|
      blob.purge
      count += 1
    end
    count
  end
end
