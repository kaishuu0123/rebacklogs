# 外向けの API。画面の API と違い、ここの形は外に約束する
# 認証はアクセストークンだけ。Cookie は見ない
class Api::V1::BaseController < ActionController::API
  include Api::TokenAuthentication

  before_action :authenticate_token!

  rescue_from Api::Error do |error|
    render json: error, status: error.status
  end

  private

  def reader
    Api::Reader.new(api_session)
  end
end
