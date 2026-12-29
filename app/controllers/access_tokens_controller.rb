# 自分のアクセストークン。システム管理者でも、この画面では自分のものだけを扱う
class AccessTokensController < ApplicationController
  before_action { authorize! :create, AccessToken }

  before_action :set_projects, only: %i[new create]

  def index
    @access_tokens = current_user.access_tokens.order(created_at: :desc)
    @project_titles = Project.where(id: @access_tokens.flat_map(&:project_ids)).pluck(:id, :title).to_h
  end

  def new
    @access_token = AccessToken.new(abilities: AccessToken::ABILITIES)
    @expiry = AccessToken::DEFAULT_EXPIRY
  end

  def create
    input = params.require(:access_token).permit(:name, :expiry, :scope, abilities: [], project_ids: [])
    @expiry = input[:expiry]
    raise ActionController::BadRequest unless AccessToken::EXPIRY_DAYS.key?(@expiry)

    @access_token = AccessToken.issue(
      user: current_user, name: input[:name].to_s.strip, expiry: @expiry, abilities: input[:abilities],
      all_projects: input[:scope] != 'selected',
      # 見られないプロジェクトは選べない
      project_ids: @projects.map(&:id) & Array(input[:project_ids]).map(&:to_i)
    )
    return render :new, status: :unprocessable_content unless @access_token.persisted?

    # 次の表示で 1 回だけ出す
    session[:new_access_token] = { 'id' => @access_token.id, 'token' => @access_token.token }
    redirect_to created_access_tokens_path, status: :see_other
  end

  def created
    issued = session.delete(:new_access_token)
    @access_token = issued && current_user.access_tokens.find_by(id: issued['id'])
    return redirect_to access_tokens_path unless @access_token

    @token = issued['token']
    @project_titles = Project.where(id: @access_token.project_ids).pluck(:id, :title).to_h
  end

  def destroy
    access_token = current_user.access_tokens.find(params[:id])
    access_token.destroy!

    redirect_to access_tokens_path, notice: t('message.access_token_revoked', name: access_token.name), status: :see_other
  end

  private

  def set_projects
    @projects = Project.accessible_by(current_ability, :read).order(:title)
  end
end
