# チケットの添付ファイルを足す・消す。できるのは、チケットを直せる人だけ
class TicketAttachmentsController < ApplicationController
  wrap_parameters false

  before_action :set_paper_trail_whodunnit
  before_action :set_ticket

  def create
    file = params.require(:file)
    return render json: { error: 'invalid' }, status: :unprocessable_entity unless file.respond_to?(:original_filename)

    if file.size > Setting.attachment_max_bytes
      return render json: { error: 'too_large', max_bytes: Setting.attachment_max_bytes }, status: :content_too_large
    end

    return render json: { error: 'storage_full' }, status: :unprocessable_content if StorageQuota.exceeded_by?(file.size)

    blob = ActiveStorage::Blob.create_and_upload!(io: file.tempfile, filename: file.original_filename,
                                                  content_type: file.content_type)
    attachment = ActiveStorage::Attachment.create!(name: 'files', record: @ticket, blob: blob)

    render json: AttachmentPresenter.call(attachment), status: :created
  end

  def destroy
    # purge は履歴を残さない消し方なので、destroy を使う。ファイルはジョブが消す
    @ticket.files.attachments.find(params[:attachment_id]).destroy!

    head :no_content
  end

  private

  def set_ticket
    @ticket = params.fetch(:type).find_by!(id: params[:id], project_id: params[:project_id])
    authorize! :manage, @ticket
  end
end
