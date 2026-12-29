# アカウント削除だけを差し替える。ほかの動きは Devise のまま
class AccountDeletionsController < Devise::RegistrationsController
  # Devise は削除の結果を見ずにログアウトするので、断られる場合を先に扱う
  def destroy
    reason = resource.deletion_blocker
    return super unless reason

    redirect_to edit_user_registration_path, alert: reason, status: :see_other
  end
end
