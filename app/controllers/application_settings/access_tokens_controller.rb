# 全員のアクセストークン。見て、取り消すだけ。値は持っていないので出せない
class ApplicationSettings::AccessTokensController < ApplicationController
  # 自分のトークンの権限(AccessToken)とは別の名前にする。同じにすると、だれでも通ってしまう
  before_action { authorize! :manage, :all_access_tokens }

  def index
    @access_tokens = AccessToken.includes(:user).order(created_at: :desc).page(params[:page])
    @project_titles = Project.where(id: @access_tokens.flat_map(&:project_ids)).pluck(:id, :title).to_h
  end

  def destroy
    access_token = AccessToken.find(params[:id])
    access_token.destroy!

    redirect_to application_settings_access_tokens_path,
                notice: t('message.access_token_revoked', name: access_token.name), status: :see_other
  end
end
