# frozen_string_literal: true

class Ability
  include CanCan::Ability

  # プロジェクトの役割は、入っているグループとの紐付けのうち、いちばん強いものが効く
  def initialize(user)
    # 全ての権限を剥奪
    cannot :manage, :all

    system_member_abilities(user) if user.has_role?(:system_member)

    if user.has_role?(:system_admin)
      can :manage, :all
    end

    # あとに書いた決まりが勝つので、最後に置く。システム管理者にも効かせる
    archived_abilities(user) if user.has_any_role?(:system_member, :system_admin)
  end

  private

  def system_member_abilities(user)
    links = GroupProject.joins(group: :group_users).where(group_users: { user_id: user.id })
    readable = links.distinct.pluck(:project_id)
    writable = links.where(role: [:project_member, :project_admin]).distinct.pluck(:project_id)
    administrable = links.project_admin.distinct.pluck(:project_id)

    public_abilities
    reader_abilities(readable)
    writer_abilities(user, writable)
    admin_abilities(administrable)
    group_abilities(user)

    can :manage, User, id: user.id
    can :manage, AccessToken, user_id: user.id
  end

  # ログインした人全員に公開されたプロジェクトは、読むだけ
  def public_abilities
    can [:read, :closed_sprints, :project_tags], Project, is_public: true
    can [:read, :closed_sprints, :kanban, :kanban_api], Sprint, project: { is_public: true }
    can :read, [Story, Task, Ticket, ProjectTicketCategory, ProjectTicketStatus, CustomField], project: { is_public: true }
    can :read, Comment, ticket: { project: { is_public: true } }
  end

  # 閲覧者
  def reader_abilities(ids)
    can [:read, :closed_sprints, :users, :project_tags], Project, id: ids
    can [:read, :closed_sprints, :kanban, :kanban_api], Sprint, project_id: ids
    can :read, [Story, Task, Ticket, ProjectTicketCategory, ProjectTicketStatus, CustomField], project_id: ids
    can :read, Comment, ticket: { project_id: ids }
  end

  # メンバー。コメントを直せるのは書いた本人だけ
  def writer_abilities(user, ids)
    can :manage, Sprint, project_id: ids
    can :manage, [Story, Task, Ticket], project_id: ids
    can :create, Comment, ticket: { project_id: ids }
    can [:update, :destroy], Comment, user_id: user.id, ticket: { project_id: ids }
  end

  # プロジェクト管理者
  def admin_abilities(ids)
    can :manage, Project, id: ids
    can :manage, [ProjectTicketCategory, ProjectTicketStatus, CustomField], project_id: ids
    can :destroy, Comment, ticket: { project_id: ids }
  end

  # アーカイブしたプロジェクトは、読むだけ。
  # プロジェクト管理者に残すのは、戻すことと消すこと、メンバーの出し入れ
  def archived_abilities(user)
    ids = Project.archived.pluck(:id)
    return if ids.empty?

    links = GroupProject.joins(group: :group_users).where(group_users: { user_id: user.id }, project_id: ids)
    if user.has_role?(:system_admin)
      readable = administrable = ids
    else
      readable = links.distinct.pluck(:project_id) | Project.archived.where(is_public: true).pluck(:id)
      administrable = links.project_admin.distinct.pluck(:project_id)
    end

    cannot :manage, Project, id: ids
    cannot :manage, [Sprint, Story, Task, Ticket, ProjectTicketCategory, ProjectTicketStatus, CustomField], project_id: ids
    cannot :manage, Comment, ticket: { project_id: ids }

    can [:read, :closed_sprints, :project_tags], Project, id: readable
    can :users, Project, id: links.distinct.pluck(:project_id)
    can [:read, :closed_sprints, :kanban, :kanban_api], Sprint, project_id: readable
    can :read, [Story, Task, Ticket, ProjectTicketCategory, ProjectTicketStatus, CustomField], project_id: readable
    can :read, Comment, ticket: { project_id: readable }

    can [:users, :settings, :groups, :add_group, :update_group, :delete_group, :unarchive, :destroy], Project, id: administrable
  end

  def group_abilities(user)
    memberships = GroupUser.where(user_id: user.id)

    can :create, Group
    can :read, Group, id: memberships.pluck(:group_id)
    # 個人グループは、名前の変更もメンバーの出し入れもできない
    can [:update, :destroy, :manage_members], Group, id: memberships.group_admin.pluck(:group_id), personal_user_id: nil
  end
end
