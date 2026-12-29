# refs: https://qiita.com/mnishiguchi/items/e15bbef61287f84b546e
class OmniauthFinishedController < ApplicationController
  skip_authorization_check only: [:finish_signup]
  before_action :authenticate_user!, except: :finish_signup

  def finish_signup
    # 認証前のアクションなので、直前に OAuth 認証を通ったセッションの本人だけに限定する
    return redirect_to new_user_session_path unless pending_signup_user_id == params[:id].to_i

    @user = User.find(params[:id])
    @provider = params[:provider]

    return unless (request.post? || request.patch?) && @user.update(user_params)

    # OAuth の場合には希望アカウントが入力された後にグループを作る
    @user.create_default_group
    # @user.use_gravatar_icon(false)
    # @user.send_confirmation_instructions unless @user.confirmed?
    session.delete(:pending_oauth_user_id)
    finish
  end

  private

  # 承認待ちの人はログインさせない
  def finish
    if @user.pending_approval?
      redirect_to new_user_session_path, notice: t('devise.registrations.signed_up_but_pending_approval')
    else
      sign_in(@user, bypass: true)
      redirect_to root_url, notice: t('devise.omniauth_callbacks.success', kind: AuthConnection::NAMES.fetch(@provider, @provider))
    end
  end

  def pending_signup_user_id
    session[:pending_oauth_user_id]
  end

  # user_paramsにアクセスするため。
  def user_params
    accessible = %i[username email]
    accessible << %i[password password_confirmation] unless params[:user][:password].blank?
    params.require(:user).permit(accessible)
  end
end
