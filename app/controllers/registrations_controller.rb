# 登録とアカウント削除だけを差し替える。ほかの動きは Devise のまま
class RegistrationsController < Devise::RegistrationsController
  # Devise は削除の結果を見ずにログアウトするので、断られる場合を先に扱う
  def destroy
    reason = resource.deletion_blocker
    return super unless reason

    redirect_to edit_user_registration_path, alert: reason, status: :see_other
  end

  protected

  def build_resource(hash = {})
    super
    resource.pending_approval = true if action_name == 'create' && Setting.registration_method == 'approval'
  end

  def after_inactive_sign_up_path_for(_resource)
    new_user_session_path
  end
end
