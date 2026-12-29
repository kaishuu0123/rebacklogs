# 登録とアカウント削除だけを差し替える。ほかの動きは Devise のまま
class RegistrationsController < Devise::RegistrationsController
  before_action :check_invitation, only: [:new, :create]

  def create
    return super unless @invitation

    # 同じリンクで同時に登録されても、1 人しか通さない
    @invitation.with_lock do
      next redirect_to_invalid_invitation unless @invitation.usable?

      super
      @invitation.use!(resource) if resource.persisted?
    end
  end

  # Devise は削除の結果を見ずにログアウトするので、断られる場合を先に扱う
  def destroy
    reason = resource.deletion_blocker
    return super unless reason

    redirect_to edit_user_registration_path, alert: reason, status: :see_other
  end

  protected

    def check_invitation
      @invitation = Invitation.find_usable(params[:invite])
      return if @invitation
      return redirect_to_invalid_invitation if params[:invite].present?

      redirect_to new_user_session_path, alert: t('message.invitation_required') if Setting.registration_method == 'invite'
    end

    def redirect_to_invalid_invitation
      redirect_to new_user_session_path, alert: t('message.invitation_invalid')
    end


  def build_resource(hash = {})
    super
    # 招待した人は、承認を待たせない
    resource.pending_approval = true if action_name == 'create' && Setting.registration_method == 'approval' && !@invitation
  end

  def after_inactive_sign_up_path_for(_resource)
    new_user_session_path
  end
end
