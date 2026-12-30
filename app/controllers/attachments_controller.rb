# 添付ファイルを返す。そのチケットを読める人だけ
class AttachmentsController < ApplicationController
  # そのまま画面に出してよい種類。ほか(HTML や SVG など)は、中のスクリプトが動かないよう保存させる
  INLINE_TYPES = %w[image/png image/jpeg image/gif image/webp].freeze

  def show
    attachment = ActiveStorage::Attachment.where(record_type: 'Ticket', name: 'files').find(params[:id])
    authorize! :read, attachment.record

    send_blob(attachment.blob)
  end

  private

  def send_blob(blob)
    inline = INLINE_TYPES.include?(blob.content_type)
    disposition = inline ? 'inline' : 'attachment'
    type = inline ? blob.content_type : 'application/octet-stream'

    # ディスクに置いたものはここから送る。外の置き場所は、短いあいだだけ使える URL へ回す
    if blob.service.respond_to?(:path_for)
      path = blob.service.path_for(blob.key)
      return head :not_found unless File.exist?(path)

      expires_in 1.hour
      send_file path, filename: blob.filename.sanitized, type: type, disposition: disposition
    else
      redirect_to blob.url(expires_in: 5.minutes, disposition: disposition, content_type: type),
                  allow_other_host: true
    end
  end
end
