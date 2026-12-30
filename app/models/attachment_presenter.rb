# 添付ファイルを、画面に渡す形にする
module AttachmentPresenter
  def self.call(attachment)
    blob = attachment.blob
    {
      id: attachment.id,
      filename: blob.filename.to_s,
      byte_size: blob.byte_size,
      content_type: blob.content_type,
      url: Rails.application.routes.url_helpers.attachment_file_path(attachment.id, blob.filename.sanitized)
    }
  end
end
