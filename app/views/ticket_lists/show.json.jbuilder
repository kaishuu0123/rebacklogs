json.page @result[:page]
json.more @result[:more]
json.tickets @result[:tickets] do |ticket|
  owner = ticket.is_a?(Task) ? @parents[ticket.ticket_id] : ticket

  json.id ticket.id
  json.generation_number ticket.generation_number
  json.type ticket.is_a?(Task) ? 'tasks' : 'stories'
  json.number ticket.ticket_number_with_ticket_prefix
  json.title ticket.title
  json.category do
    category = owner&.project_ticket_category
    category ? json.extract!(category, :id, :title, :color) : json.null!
  end
  json.status do
    ticket.project_ticket_status ? json.extract!(ticket.project_ticket_status, :id, :title) : json.null!
  end
  json.assignee do
    ticket.assignee ? json.extract!(ticket.assignee, :id, :username) : json.null!
  end
  json.sprint do
    owner&.sprint ? json.extract!(owner.sprint, :id, :title, :closed) : json.null!
  end
end
