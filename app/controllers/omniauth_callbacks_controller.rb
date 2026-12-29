# refs: https://qiita.com/mnishiguchi/items/e15bbef61287f84b546e
class OmniauthCallbacksController < Devise::OmniauthCallbacksController
  # いくつプロバイダーを利用しようが処理は共通しているので本メソッドをエイリアスとして流用。
  def callback_for_all_providers
    auth = request.env['omniauth.auth']
    # 名前を指定して登録した戦略(oidc)は、シンボルで返る
    auth.provider = auth.provider.to_s if auth
    return redirect_to new_user_session_path, alert: t('message.external_login_refused') unless auth && available?(auth)

    user = OAuthService::GetOAuthUser.call(auth, invite_token: request.env.dig('omniauth.params', 'invite'))
    provider_name = AuthConnection::NAMES.fetch(auth.provider)

    if !user.email_verified?
      flash[:warning] = t('.need_info_before_signup', default: 'We need your email address before proceeding.')
      session[:pending_oauth_user_id] = user.id
      redirect_to finish_signup_path(user, provider: auth.provider)
    elsif !user.active_for_authentication?
      redirect_to new_user_session_path, alert: t("devise.failure.#{user.inactive_message}")
    else
      sign_in_and_redirect user, event: :authentication
      set_flash_message(:notice, :success, kind: provider_name) if is_navigational_format?
    end
  rescue OAuthService::GetOAuthUser::Refused => e
    redirect_to new_user_session_path, alert: t(e.message)
  end

  alias oidc callback_for_all_providers
  alias github callback_for_all_providers
  alias google_oauth2 callback_for_all_providers

  private

  # 行き来している間に切られた接続では、入れない
  def available?(auth)
    AuthConnection.for(auth.provider).available?
  end
end
