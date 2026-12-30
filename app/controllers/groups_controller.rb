class GroupsController < ApplicationController
  before_action :set_group, except: [:index, :create, :search_by_name]
  # 個人グループは、システム管理者でも中身を変えない
  before_action :refuse_personal_group, only: [:update, :add_member, :update_member, :remove_member]

  def index
    authorize! :read, Group
    mine = GroupUser.where(user_id: current_user.id)
    @roles = mine.to_h { |m| [m.group_id, m.role] }
    @groups = Group.where(id: mine.select(:group_id)).includes(:group_users, :group_projects)
                   .sort_by { |g| [g.personal? ? 0 : 1, g.name, g.id] }
  end

  def show
    authorize! :read, @group
    @memberships = @group.group_users.includes(:user).order(role: :desc, created_at: :asc)
    @links = @group.group_projects.includes(:project).order(:id)
    @can_manage = !@group.personal? && can?(:manage_members, @group)
    @member = @memberships.find { |m| m.user_id == current_user.id }
  end

  def create
    authorize! :create, Group
    group = Group.new(group_params)

    if group.save
      group.group_users.create!(user: current_user, role: :group_admin)
      redirect_to group_path(group), notice: t('groups.created')
    else
      redirect_to groups_path, alert: group.errors.full_messages.first
    end
  end

  def update
    authorize! :update, @group

    if @group.update(group_params)
      redirect_back_or_to group_path(@group), notice: t('groups.updated'), status: :see_other
    else
      redirect_back_or_to group_path(@group), alert: @group.errors.full_messages.first, status: :see_other
    end
  end

  def destroy
    authorize! :destroy, @group

    if @group.destroy
      redirect_to list_path, notice: t('groups.destroyed'), status: :see_other
    else
      redirect_back_or_to group_path(@group), alert: @group.errors.full_messages.first, status: :see_other
    end
  end

  def add_member
    authorize! :manage_members, @group
    user = User.kept.find_by('lower(username) = ?', params[:username].to_s.strip.downcase)
    return redirect_back_or_to group_path(@group), alert: t('groups.user_not_found'), status: :see_other unless user

    membership = @group.group_users.create(user: user)
    back_to_group(membership.persisted?, membership)
  end

  def update_member
    authorize! :manage_members, @group
    membership = @group.group_users.find_by!(user_id: params[:user_id])
    role = params[:role].to_s
    raise ActionController::BadRequest unless GroupUser.roles.key?(role)

    back_to_group(membership.update(role: role), membership)
  end

  # ほかの人を外せるのはグループ管理者。自分が抜けるのは、だれでもできる
  def remove_member
    membership = @group.group_users.find_by!(user_id: params[:user_id])
    leaving = membership.user_id == current_user.id
    leaving ? authorize!(:read, @group) : authorize!(:manage_members, @group)

    removed = membership.destroy
    return redirect_to groups_path, notice: t('groups.left'), status: :see_other if removed && leaving

    back_to_group(removed, membership)
  end

  def search_by_name
    authorize! :read, Group

    name = params[:name].to_s
    matched = Group.where('name LIKE ?', "%#{ActiveRecord::Base.sanitize_sql_like(name)}%")
    matched = matched.includes(group_users: :user).order(:name, :id).limit(20)
    return @groups = matched if current_user.has_role?(:system_admin)

    # 入っているグループと、人(個人グループ)。人は 3 文字以上打たないと出さない
    own = matched.where(id: GroupUser.where(user_id: current_user.id).select(:group_id))
    @groups = name.length >= 3 ? own.or(matched.where.not(personal_user_id: nil)) : own
  end

  private

  # 管理画面から消したときは、管理画面の一覧へ戻る
  def list_path
    from_admin = request.referer.to_s.include?('/application_settings/')
    from_admin && can?(:manage, :all) ? application_settings_group_managements_path : groups_path
  end

  def set_group
    @group = Group.find(params[:id])
  end

  def group_params
    params.require(:group).permit(:name)
  end

  def refuse_personal_group
    return unless @group.personal?

    authorize! :read, @group
    redirect_back_or_to group_path(@group), alert: t('groups.personal_fixed'), status: :see_other
  end

  def back_to_group(done, membership)
    flash_key = done ? { notice: t('groups.updated') } : { alert: membership.errors.full_messages.first }
    redirect_back_or_to group_path(@group), **flash_key, status: :see_other
  end
end
