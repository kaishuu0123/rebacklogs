# 1 回の要求ぶんの MCP サーバー
module Api::McpServer
  INSTRUCTIONS = <<~TEXT.freeze
    Re:Backlogs is a project management tool. Tickets are stories and tasks, numbered like "REEN-2"; a task belongs to a story.
    Sprint and category belong to the story. Use get_project to learn the statuses, categories, members and open sprints you can choose from.
    Read a ticket with get_ticket before you change it, and pass its generation_number to update_ticket.
  TEXT

  def self.build(session)
    MCP::Server.new(
      name: 'rebacklogs', title: 'Re:Backlogs', version: REBACKLOGS_VERSION, instructions: INSTRUCTIONS,
      tools: Api::McpTools::ALL, server_context: { session: session },
      configuration: MCP::Configuration.new(exception_reporter: ->(error, _context) { Rails.error.report(error) })
    )
  end
end
