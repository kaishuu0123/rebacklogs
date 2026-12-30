# 添付ファイルを置いた人と消した人を、チケットと同じ PaperTrail に残す。
# アイコンの画像は対象にしない
ActiveSupport.on_load(:active_storage_attachment) do
  has_paper_trail on: %i[create destroy],
                  if: ->(attachment) { attachment.name == 'files' },
                  # 消したあとはファイル名が引けなくなるので、変化の欄に持つ
                  meta: { object_changes: ->(attachment) { AttachmentHistory.changes(attachment) } }
end
