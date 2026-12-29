class ApplicationSettings::ExternalLoginsController < ApplicationController
  authorize_resource class: false

  before_action :set_connection, only: %i[edit update]
  before_action :set_saml, only: %i[certificate regenerate_certificate]

  def index
    @connections = AuthConnection::KINDS.map { |kind| AuthConnection.for(kind) }
  end

  def edit
  end

  def edit_local
  end

  # 環境変数で固定しているときは、画面の値を受け付けない
  def update_local
    policy = params[:new_user_policy]
    raise ActionController::BadRequest unless NewUserPolicy::VALUES.include?(policy) && !NewUserPolicy.fixed('local')

    Setting.local_new_user_policy = policy
    redirect_to application_settings_external_logins_path,
                notice: t('auth_connections.saved', name: t('auth_connections.local')), status: :see_other
  end

  def update
    @connection.apply(params.require(:connection).permit(
        :enabled, :client_id, :client_secret, :new_user_policy, :link_by_email, :trust_unverified_email, *AuthConnection::SETTINGS
      ))

    @connection.generate_certificate if @connection.saml? && @connection.sign_requests? && @connection.sp_private_key.blank?

    if reload_metadata && @connection.save
      redirect_to application_settings_external_logins_path,
                  notice: t('auth_connections.saved', name: @connection.name), status: :see_other
    else
      render :edit, status: :unprocessable_content
    end
  end

  def site_url
    url = params[:site_url].to_s.strip.chomp('/')

    if url.blank? || origin?(url)
      Setting.site_url = url
      redirect_to application_settings_external_logins_path, notice: t('auth_connections.site_url_saved'), status: :see_other
    else
      redirect_to application_settings_external_logins_path, alert: t('auth_connections.errors.site_url'), status: :see_other
    end
  end

  # 署名の証明書を配る。秘密の鍵は出さない
  def certificate
    return head :not_found if @connection.sp_certificate.blank?

    send_data @connection.sp_certificate, filename: 'rebacklogs-saml.pem', type: 'application/x-pem-file'
  end

  def regenerate_certificate
    years = params[:years].to_i
    raise ActionController::BadRequest unless AuthConnection::CERTIFICATE_YEARS.include?(years)

    @connection.generate_certificate(years)
    @connection.save!
    redirect_to edit_application_settings_external_login_path('saml'), notice: t('auth_connections.certificate_regenerated'), status: :see_other
  end

  # IdP のメタデータを読んで、フォームを埋める値を返す
  def metadata
    values = SamlMetadata.load(params[:url].to_s.strip)
    expires_at = AuthConnection.new(kind: 'saml', idp_cert: values[:idp_cert]).idp_cert_expires_at
    render json: { ok: true, message: t('auth_connections.metadata.ok'), values: values,
                   expires: expires_at && t('auth_connections.certificate_expires', date: l(expires_at.to_date)) }
  rescue SamlMetadata::Unreadable => e
    render json: { ok: false, message: t('auth_connections.metadata.failed', reason: e.message.truncate(300)) }
  end

  # 保存する前に、発行元の設定を読めるか試す
  def test
    OpenIDConnect::Discovery::Provider::Config.discover!(params[:issuer].to_s.strip)
    render json: { ok: true, message: t('auth_connections.test.ok') }
  rescue StandardError => e
    render json: { ok: false, message: t('auth_connections.test.failed', reason: e.message.truncate(300)) }
  end

  private

  def set_saml
    @connection = AuthConnection.for('saml')
  end

  # メタデータの URL があるときは、保存のたびに読み直す。切るときは読まない
  def reload_metadata
    return true unless @connection.saml? && @connection.enabled? && @connection.idp_metadata_url.present?

    SamlMetadata.load(@connection.idp_metadata_url).each { |key, value| @connection.public_send("#{key}=", value) }
    true
  rescue SamlMetadata::Unreadable => e
    @connection.errors.add(:base, t('auth_connections.metadata.failed', reason: e.message.truncate(300)))
    false
  end

  def set_connection
    raise ActiveRecord::RecordNotFound unless AuthConnection::KINDS.include?(params[:kind])

    @connection = AuthConnection.for(params[:kind])
  end

  # 「https://ホスト名」の形だけ受け付ける
  def origin?(url)
    uri = URI.parse(url)
    uri.is_a?(URI::HTTP) && uri.host.present? && uri.path.empty? && uri.query.nil? && uri.fragment.nil?
  rescue URI::InvalidURIError
    false
  end
end
