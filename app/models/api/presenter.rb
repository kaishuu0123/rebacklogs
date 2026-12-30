# 外向けの JSON の形。関連する項目は、ID と名前を併記する
module Api::Presenter
  module_function

  def reference(record, label = :title)
    record && { id: record.id, name: record.public_send(label) }
  end

  def number(ticket)
    "#{ticket.project.ticket_prefix}-#{ticket.ticket_number}"
  end

  def kind(ticket)
    ticket.type.to_s.downcase
  end

  def project(project)
    { id: project.id, prefix: project.ticket_prefix, name: project.title, public: project.is_public?, archived: project.archived? }
  end

  def custom_field(field)
    { id: field.id, name: field.title, type: field.field_type }.merge(field.select? ? { choices: field.options } : {})
  end

  def sprint(sprint)
    return unless sprint

    { id: sprint.id, name: sprint.title, starts_on: sprint.start_datetime&.to_date, ends_on: sprint.end_datetime&.to_date,
      closed: sprint.closed? }
  end

  # 一覧に出す分だけ
  def ticket_summary(ticket)
    { number: number(ticket), type: kind(ticket), title: ticket.title,
      status: reference(ticket.project_ticket_status), assignee: reference(ticket.assignee, :username) }
  end
end
