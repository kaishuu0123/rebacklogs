class GroupsController < ApplicationController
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
end
