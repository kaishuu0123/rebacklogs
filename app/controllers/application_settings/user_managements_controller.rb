class ApplicationSettings::UserManagementsController < ApplicationController
  authorize_resource class: false
  before_action :set_user, only: [:edit, :update, :destroy, :destroy_image, :approve, :suspend, :resume]

  USER_PER_PAGE = 25
  # 並べ替えに使う式。役割は、昇順で管理者が先
  SORTS = {
    'username' => 'lower(users.username)',
    'email' => 'lower(users.email)',
    'role' => "NOT EXISTS (SELECT 1 FROM users_roles ur JOIN roles r ON r.id = ur.role_id WHERE ur.user_id = users.id AND r.name = 'system_admin')",
    'created_at' => 'users.created_at'
  }.freeze

  def index
    @new_invitation_url = session.delete(:new_invitation_url)
    @invitations = Invitation.usable.includes(:created_by).order(:created_at)
    @query = params[:q].to_s.strip
    @sort = SORTS.key?(params[:sort]) ? params[:sort] : 'username'
    @direction = params[:direction] == 'desc' ? 'desc' : 'asc'
    order = Arel.sql("#{SORTS.fetch(@sort)} #{@direction}")
    users = User.includes(:roles, image_attachment: :blob).order(order, :id)
    @include_deleted = params[:deleted] == '1'
    users = users.kept unless @include_deleted
    if @query.present?
      like = "%#{User.sanitize_sql_like(@query)}%"
      users = users.where('users.username ILIKE :like OR users.email ILIKE :like OR users.deleted_username ILIKE :like', like: like)
    end
    @users = users.page(params[:page]).per(USER_PER_PAGE)
  end

  def edit
  end

  # プロフィールと権限をまとめて保存する
  def update
    attributes = user_params
    role = attributes.delete(:role)
    attributes.delete(:image) if attributes[:image].blank?

    error = role_error(role)
    if error.nil? && User.transaction { @user.update(attributes) && change_role(role) }
      redirect_to edit_application_settings_user_management_path(@user), notice: t('message.user_updated'), status: :see_other
    else
      flash.now[:alert] = error || @user.errors.full_messages.first
      render :edit, status: :unprocessable_content
    end
  end

  # 承認を断るときは、行ごと消す。ほかは中身を消して行を残す
  def destroy
    removed = @user.pending_approval? ? @user.destroy : @user.anonymize!
    flash_key = removed ? { notice: t('message.user_destroyed') } : { alert: @user.errors.full_messages.first }
    redirect_to application_settings_user_managements_path, **flash_key, status: :see_other
  end

  def suspend
    flash_key = if @user == current_user
                  { alert: t('message.cannot_suspend_yourself') }
                elsif @user.suspend!
                  { notice: t('message.user_suspended', name: @user.username) }
                else
                  { alert: @user.errors.full_messages.first }
                end
    redirect_to application_settings_user_managements_path, **flash_key, status: :see_other
  end

  def resume
    @user.resume!

    redirect_to application_settings_user_managements_path, notice: t('message.user_resumed', name: @user.username), status: :see_other
  end

  def approve
    @user.update_column(:pending_approval, false)

    redirect_to application_settings_user_managements_path, notice: t('message.user_approved', name: @user.username), status: :see_other
  end

  def destroy_image
    @user.image.purge

    redirect_to edit_application_settings_user_management_path(@user), notice: t('message.user_updated'), status: :see_other
  end

  private

  def role_error(role)
    return if role.nil?
    return t('message.unknown_role') unless Role::ALL_ROLES.map(&:to_s).include?(role)

    t('message.last_system_admin') if role != 'system_admin' && @user.last_system_admin?
  end

  def change_role(role)
    return true if role.nil? || @user.system_role.to_s == role

    @user.roles.map(&:name).each { |name| @user.remove_role(name) }
    @user.add_role(role)
    true
  end

  def user_params
    params.require(:user).permit(:username, :email, :image, :role)
  end

  def set_user
    @user = User.kept.find(params[:id])
  end
end
