# 添付ファイルの履歴(PaperTrail)に持つ中身
module AttachmentHistory
  ITEM_TYPE = 'ActiveStorage::Attachment'

  # PaperTrail の object_changes と同じ { 項目 => [前, 後] } の形
  def self.changes(attachment)
    values = { 'record_id' => attachment.record_id,
               'filename' => attachment.blob.filename.to_s,
               'byte_size' => attachment.blob.byte_size }
    # 作った直後の記録は [なし, 値]、消すときの記録は [値, なし]
    changes = values.transform_values { |value| attachment.previously_new_record? ? [nil, value] : [value, nil] }
    PaperTrail.serializer.dump(changes)
  end

  # そのチケットたちの添付の履歴を消す(プロジェクトを消すとき)
  def self.delete_for(ticket_ids)
    wanted = ticket_ids.to_set
    ids = PaperTrail::Version.where(item_type: ITEM_TYPE).find_each.filter_map do |version|
      changes = PaperTrail.serializer.load(version.object_changes)
      version.id if changes['record_id'].compact.any? { |id| wanted.include?(id) }
    end
    PaperTrail::Version.where(id: ids).delete_all
  end
end
