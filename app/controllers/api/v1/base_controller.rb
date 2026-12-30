# 外向けの API。画面の API と違い、ここの形は外に約束する
# 認証はアクセストークンだけ。Cookie は見ない
class Api::V1::BaseController < ActionController::API
  include Api::TokenAuthentication

  wrap_parameters false

  before_action :authenticate_token!

  rescue_from Api::Error do |error|
    render json: error, status: error.status
  end

  private

  def writer
    Api::Writer.new(api_session)
  end

  # JSON の本体。URL の値は混ぜない
  def input
    request.request_parameters
  end

  def reader
    Api::Reader.new(api_session)
  end
end
