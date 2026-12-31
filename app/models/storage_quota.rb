# 置けるファイルの合計の上限。添付とアイコンを合わせて数える。0 なら制限しない
module StorageQuota
  def self.used_bytes
    ActiveStorage::Blob.sum(:byte_size)
  end

  # これだけ足すと、上限を超えるか
  def self.exceeded_by?(bytes)
    limit = Setting.attachment_total_max_megabytes
    limit.positive? && used_bytes + bytes > limit.megabytes
  end
end
