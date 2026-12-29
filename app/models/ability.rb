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
    can :read, [Story, Task, Ticket, ProjectTicketCategory, ProjectTicketStatus], project: { is_public: true }
    can :read, Comment, ticket: { project: { is_public: true } }
  end

  # 閲覧者
  def reader_abilities(ids)
    can [:read, :closed_sprints, :users, :project_tags], Project, id: ids
    can [:read, :closed_sprints, :kanban, :kanban_api], Sprint, project_id: ids
    can :read, [Story, Task, Ticket, ProjectTicketCategory, ProjectTicketStatus], project_id: ids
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
    can :manage, [ProjectTicketCategory, ProjectTicketStatus], project_id: ids
    can :destroy, Comment, ticket: { project_id: ids }
  end

  def group_abilities(user)
    memberships = GroupUser.where(user_id: user.id)

    can :create, Group
    can :read, Group, id: memberships.pluck(:group_id)
    # 個人グループは、名前の変更もメンバーの出し入れもできない
    can [:update, :destroy, :manage_members], Group, id: memberships.group_admin.pluck(:group_id), personal_user_id: nil
  end
end
