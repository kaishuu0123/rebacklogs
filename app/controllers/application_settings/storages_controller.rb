# 添付ファイルとアイコンの置き場所の設定
class ApplicationSettings::StoragesController < ApplicationController
  authorize_resource class: false

  def show
    @current = StorageService.current
    @service = @current
    @unused = UnattachedFiles.summary
  end

  def purge_unattached
    result = UnattachedFiles.purge
    flash[:notice] = t('storage_services.purged', count: result.deleted) if result.deleted.positive?
    flash[:alert] = t('storage_services.purge_failed', count: result.failed) if result.failed.positive?
    redirect_to application_settings_storage_path, status: :see_other
  end

  # 読み書きできることを確かめてから、切り替える
  def update
    @current = StorageService.current
    @service = prepare
    @unused = UnattachedFiles.summary
    megabytes = Integer(params[:max_megabytes].to_s, exception: false)

    @service.errors.add(:base, t('storage_services.errors.size', max: MAX_MEGABYTES)) unless megabytes&.between?(1, MAX_MEGABYTES)
    # 空は、制限しない
    total = Integer(params[:total_max_megabytes].presence || '0', 10, exception: false)
    @service.errors.add(:base, t('storage_services.errors.total_size')) unless total && total >= 0

    check_connection if @service.errors.empty?
    return render :show, status: :unprocessable_content if @service.errors.any?

    Setting.attachment_max_megabytes = megabytes
    Setting.attachment_total_max_megabytes = total
    @service.activate!
    StorageSwitch.ensure_current!
    redirect_to application_settings_storage_path, notice: t('storage_services.saved'), status: :see_other
  end

  def test
    service = prepare
    return render json: { ok: false, message: service.errors.full_messages.join(' ') } unless service.errors.empty?

    service.test_connection!
    render json: { ok: true, message: t('storage_services.test.ok') }
  rescue StandardError => e
    render json: { ok: false, message: t('storage_services.test.failed', reason: e.message.truncate(300)) }
  end

  MAX_MEGABYTES = 1024

  private

  def prepare
    kind = params[:kind].to_s
    raise ActionController::BadRequest unless StorageService::KINDS.include?(kind)

    input = params[kind].is_a?(ActionController::Parameters) ? params[kind] : ActionController::Parameters.new
    StorageService.prepare(kind, input.permit(:secret, *StorageService::SETTINGS.fetch(kind))).tap(&:valid?)
  end

  def check_connection
    return if @service.disk?

    @service.test_connection!
  rescue StandardError => e
    @service.errors.add(:base, t('storage_services.test.failed', reason: e.message.truncate(300)))
  end
end
