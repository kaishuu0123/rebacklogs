# アカウント削除だけを差し替える。ほかの動きは Devise のまま
class AccountDeletionsController < Devise::RegistrationsController
  # Devise は削除の結果を見ずにログアウトするので、断られる場合を先に扱う
  def destroy
    return super if resource.comments.none?

    redirect_to edit_user_registration_path, alert: t('message.cannot_delete_user_with_comments'), status: :see_other
  end
end
