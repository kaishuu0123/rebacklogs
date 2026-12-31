class ProfilesController < ApplicationController
  authorize_resource :user

  def index
  end

  def update
    respond_to do |format|
      if current_user.update(profile_params)
        format.html { redirect_to profiles_path, notice: t('message.profile_updated') }
      else
        format.html { render :index, status: :unprocessable_entity }
      end
    end
  end

  def update_password
    respond_to do |format|
      if current_user.update_with_password(password_params)
        # この画面のログインは保つ。ほかの端末のログインは、パスワードが変わると切れる
        bypass_sign_in(current_user)
        format.html { redirect_to profiles_path, notice: t('message.password_updated') }
      else
        format.html { render :index }
      end
    end
  end

  # def use_gravatar
  #   current_user.use_gravatar_icon

  #   respond_to do |format|
  #     format.html { redirect_to profiles_path, notice: t('message.profile_updated') }
  #   end
  # end

  def destroy_image
    current_user.image.purge

    redirect_to profiles_path, notice: t('message.profile_updated')
  end

  private

  def profile_params
    params.fetch(:user, {}).permit(:username, :image)
  end

  def password_params
    params.fetch(:user, {}).permit(:current_password, :password, :password_confirmation)
  end
end
