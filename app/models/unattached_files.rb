# どこからも使われていないファイルの片付け。
# ジョブは再起動で消えることがあるので、消し残しが出る
module UnattachedFiles
  # 置いた直後のファイルは、これから添付されることがあるので残す
  KEEP_FOR = 2.days

  Result = Data.define(:deleted, :failed)

  class << self
    # before より前に置いたものの、数と合計サイズ
    def summary(before = KEEP_FOR.ago)
      scopes = [unattached(before), ActiveStorage::Blob.where(id: orphaned(before).select(:blob_id))]
      { count: scopes.sum(&:count), bytes: scopes.sum { |scope| scope.sum(:byte_size) } }
    end

    # before より前に置いたものを消す。1 件の失敗で、残りを止めない
    def purge(before = KEEP_FOR.ago)
      deleted = failed = 0
      [unattached(before), orphaned(before)].each do |scope|
        scope.find_each do |file|
          file.purge
          deleted += 1
        rescue StandardError => e
          Rails.logger.error("UnattachedFiles: #{file.class} #{file.id}: #{e.class}: #{e.message}")
          failed += 1
        end
      end
      Result.new(deleted:, failed:)
    end

    private

    def unattached(before)
      ActiveStorage::Blob.unattached.where(created_at: ...before)
    end

    # チケットは消えたのに、添付の記録だけ残ったもの
    def orphaned(before)
      ActiveStorage::Attachment.where(record_type: 'Ticket')
                               .where.not(record_id: Ticket.unscoped.select(:id))
                               .joins(:blob).where(active_storage_blobs: { created_at: ...before })
    end
  end
end
