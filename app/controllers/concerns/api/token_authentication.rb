# トークンは Authorization: Bearer と X-Rebacklogs-Token のどちらでも受ける
# 前段で Basic 認証をかけていると Authorization は使えないので、Bearer でなければ専用ヘッダーを見る
module Api::TokenAuthentication
  extend ActiveSupport::Concern

  private

  attr_reader :api_session

  def authenticate_token!
    bearer = request.authorization.to_s[/\ABearer\s+(\S+)\z/i, 1]
    access_token = AccessToken.authenticate(bearer || request.headers['X-Rebacklogs-Token'])

    if access_token
      @api_session = Api::Session.new(access_token, base_url: Setting.site_url.presence || request.base_url)
    else
      response.set_header('WWW-Authenticate', 'Bearer')
      render json: { error: 'unauthorized', message: 'Send a valid access token as "Authorization: Bearer <token>" or "X-Rebacklogs-Token: <token>".' },
             status: :unauthorized
    end
  end
end
