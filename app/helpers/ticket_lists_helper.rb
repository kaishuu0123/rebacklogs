module TicketListsHelper
  # 条件で選べる値
  def ticket_filter_options(project)
    # メンバーの一覧は、公開プロジェクトを見に来ただけの人には出さない。担当者はチケットに出ている人に限る
    assignees = User.where(id: Ticket.where(project_id: project.id).select(:assignee_id))
    members = can?(:users, project) ? project.users.sort_by(&:username) : []
    assignees = assignees.or(User.where(id: members.map(&:id)))

    {
      statuses: project.project_ticket_statuses.order(:sort_order).map { |s| { value: s.id.to_s, label: s.title, done: s.is_done } },
      categories: project.project_ticket_categories.order(:sort_order).map { |c| { value: c.id.to_s, label: c.title } },
      assignees: assignees.order(:username).map { |u| { value: u.id.to_s, label: u.username } },
      # まとめて担当にできるのは、いまのメンバーだけ
      members: members.map { |u| { value: u.id.to_s, label: u.username } },
      sprints: project.sprints.reorder(created_at: :desc, id: :desc).map { |s| { value: s.id.to_s, label: s.title, closed: s.closed } },
      tags: Tag.where(project: project).order(:name).map { |t| { value: t.id.to_s, label: t.name } },
      customFields: project.custom_fields.order(:sort_order, :id).map { |f| { id: f.id, title: f.title, type: f.field_type, options: f.options } }
    }
  end
end
