class ApplicationSettings::InvitationsController < ApplicationController
  authorize_resource class: false

  def create
    days = params[:days].to_i
    raise ActionController::BadRequest unless Invitation::EXPIRY_DAYS.include?(days)

    invitation = Invitation.issue!(days: days, created_by: current_user)
    # 通知(flash)に載せると画面の隅に流れて消えるので、別に持つ。次の表示で 1 回だけ出す
    session[:new_invitation_url] = new_user_registration_url(invite: invitation.token)

    redirect_to application_settings_user_managements_path, status: :see_other
  end

  def destroy
    Invitation.find(params[:id]).destroy!

    redirect_to application_settings_user_managements_path, notice: t('message.invitation_revoked'), status: :see_other
  end
end
