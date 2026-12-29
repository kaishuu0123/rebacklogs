class ApplicationSettings::ExternalLoginsController < ApplicationController
  authorize_resource class: false

  before_action :set_connection, only: %i[edit update]

  def index
    @connections = AuthConnection::KINDS.map { |kind| AuthConnection.for(kind) }
  end

  def edit
  end

  def update
    @connection.apply(params.require(:connection).permit(
        :enabled, :client_id, :client_secret, :new_user_policy, :link_by_email, :trust_unverified_email, *AuthConnection::SETTINGS
      ))

    if @connection.save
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

  # 保存する前に、発行元の設定を読めるか試す
  def test
    OpenIDConnect::Discovery::Provider::Config.discover!(params[:issuer].to_s.strip)
    render json: { ok: true, message: t('auth_connections.test.ok') }
  rescue StandardError => e
    render json: { ok: false, message: t('auth_connections.test.failed', reason: e.message.truncate(300)) }
  end

  private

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
