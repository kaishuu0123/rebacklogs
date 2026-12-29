module TicketsHelper
  # URL の ?ticket=PRJ-2 で指定されたチケット。画面を開いたときに詳細を出すために使う。
  # そのプロジェクトのチケットでなければ nil
  def initial_ticket(project, number = params[:ticket])
    prefix, ticket_number = number.to_s.match(/\A([A-Za-z]+)-([0-9]+)\z/)&.captures
    return unless prefix == project.ticket_prefix

    ticket = Ticket.find_by(project: project, ticket_number: ticket_number)
    return unless ticket

    { type: ticket.type == 'Task' ? 'tasks' : 'stories', id: ticket.id, number: ticket.ticket_number_with_ticket_prefix }
  end
end
