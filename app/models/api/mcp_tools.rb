# MCP の道具。読み書きは Api::Reader / Api::Writer がする
# 消す・まとめて変える・Sprint を閉じる・ユーザーや設定の管理は、道具にしない
module Api::McpTools
  READ = { read_only_hint: true, destructive_hint: false, idempotent_hint: true, open_world_hint: false }.freeze
  # 足すだけ
  ADD = { read_only_hint: false, destructive_hint: false, idempotent_hint: false, open_world_hint: false }.freeze
  # 上書きする
  CHANGE = ADD.merge(destructive_hint: true).freeze

  def self.string(description) = { type: 'string', description: description }
  def self.reference(description) = { type: %w[string integer], description: "#{description} (name or ID)" }
  def self.names(description) = { type: 'array', items: { type: 'string' }, description: description }

  def self.values(description) = { type: 'object', additionalProperties: { type: %w[string number null] }, description: description }

  NUMBER = string('Ticket number, such as "REEN-2"')
  PREFIX = string('Project prefix, such as "REEN" (see list_projects)')

  # エラーは、次に何をすればよいか(選べる値など)ごと返す
  def self.define(name:, title:, description:, annotations:, properties: {}, required: [], &operation)
    schema = { type: 'object', properties: properties, additionalProperties: false }
    schema[:required] = required if required.any?

    MCP::Tool.define(name: name, title: title, description: description, annotations: annotations, input_schema: schema) do |server_context:, **input|
      result = operation.call(server_context[:session], input)
      MCP::Tool::Response.new([{ type: 'text', text: result.to_json }])
    rescue Api::Error => e
      MCP::Tool::Response.new([{ type: 'text', text: e.to_json }], error: true)
    end
  end

  def self.reader(session) = Api::Reader.new(session)
  def self.writer(session) = Api::Writer.new(session)

  LIST_PROJECTS = define(
    name: 'list_projects', title: 'List projects', annotations: READ,
    description: 'List the projects this token can use.'
  ) { |session, _input| reader(session).projects }

  GET_PROJECT = define(
    name: 'get_project', title: 'Read a project', annotations: READ,
    description: 'Read a project: its statuses, categories, members and open sprints (with their IDs).',
    properties: { project: PREFIX }, required: ['project']
  ) { |session, input| reader(session).project(input[:project]) }

  SEARCH_TICKETS = define(
    name: 'search_tickets', title: 'Search tickets', annotations: READ,
    description: "Search stories and tasks. All conditions are combined with AND. Finished tickets are included; use state open to leave them out. Newest first. Returns #{Api::TicketSearch::PER_PAGE} tickets a page.",
    properties: {
      project: PREFIX,
      q: string('Words to find in the title or the body'),
      type: { type: 'string', enum: %w[story task] },
      state: { type: 'string', enum: Api::TicketSearch::STATES, description: 'Default: all' },
      status: reference('Status'),
      category: reference('Category'),
      assignee: string('"me", "none", or a username'),
      sprint: reference('Sprint, or "backlog" for tickets in no sprint'),
      tag: string('Tag name'),
      custom_fields: values('Custom field name and the value it must equal (see get_project)'),
      page: { type: 'integer', minimum: 1 }
    }
  ) { |session, input| reader(session).tickets(input) }

  GET_TICKET = define(
    name: 'get_ticket', title: 'Read a ticket', annotations: READ,
    description: 'Read a ticket: description, comments, tasks, and the generation_number needed to change it.',
    properties: { number: NUMBER }, required: ['number']
  ) { |session, input| reader(session).ticket(input[:number]) }

  GET_SPRINT = define(
    name: 'get_sprint', title: 'Read a sprint', annotations: READ,
    description: 'Read a sprint: its stories, their tasks, and the progress. Get the sprint ID from get_project.',
    properties: { id: { type: 'integer', description: 'Sprint ID' } }, required: ['id']
  ) { |session, input| reader(session).sprint(input[:id]) }

  GET_VELOCITY = define(
    name: 'get_velocity', title: 'Read the velocity', annotations: READ,
    description: "Read the points of finished stories in each closed sprint of a project, newest first, and the average of the last #{Sprint::VELOCITY_SPRINTS}.",
    properties: { project: PREFIX }, required: ['project']
  ) { |session, input| reader(session).velocity(input[:project]) }

  GET_TICKET_HISTORY = define(
    name: 'get_ticket_history', title: "Read a ticket's history", annotations: READ,
    description: 'Read who changed what in a ticket, and when.',
    properties: { number: NUMBER }, required: ['number']
  ) { |session, input| reader(session).history(input[:number]) }

  TASK = {
    type: 'object', additionalProperties: false, required: ['title'],
    properties: {
      title: string('Title'), body: string('Description (Markdown)'), status: reference('Status'),
      assignee: string('"me", "none", or a username'), points: { type: %w[number null] },
      custom_fields: values('Custom field name and value')
    }
  }.freeze

  CREATE_TICKET = define(
    name: 'create_ticket', title: 'Create a ticket', annotations: ADD,
    description: 'Create a story (with its tasks, if you like) or a task in an existing story. If anything fails, nothing is created.',
    properties: {
      project: PREFIX,
      type: { type: 'string', enum: %w[story task], description: 'Default: story' },
      title: string('Title'),
      body: string('Description (Markdown)'),
      status: reference('Status. Default: the first status of the project'),
      category: reference('Category (stories only)'),
      assignee: string('"me", "none", or a username'),
      sprint: reference('Open sprint, or "backlog" (stories only)'),
      points: { type: %w[number null] },
      story: string('Number of the story the task belongs to (tasks only)'),
      tags: names('Tag names. Unknown tags are created'),
      custom_fields: values('Custom field name and value (see get_project)'),
      tasks: { type: 'array', items: TASK, description: 'Tasks to create under the story (stories only)' }
    },
    required: %w[project title]
  ) { |session, input| writer(session).create_ticket(input) }

  UPDATE_TICKET = define(
    name: 'update_ticket', title: 'Change a ticket', annotations: CHANGE,
    description: 'Change fields of a ticket, move it to a sprint, or reorder it. Send only what you change. ' \
                 'Read the ticket with get_ticket first: if someone changed it since that generation_number, nothing is saved and the changes are returned.',
    properties: {
      number: NUMBER,
      generation_number: { type: 'integer', description: 'generation_number from get_ticket' },
      title: string('Title'),
      body: string('Description (Markdown). Replaces the whole text'),
      status: reference('Status'),
      category: reference('Category, or "none" (stories only)'),
      assignee: string('"me", "none", or a username'),
      sprint: reference('Open sprint, or "backlog" (stories only)'),
      points: { type: %w[number null] },
      story: string('Number of the story to move the task to (tasks only)'),
      position: { type: %w[string integer], description: '"top", "bottom", or the position from the top (0 is first)' },
      custom_fields: values('Custom field name and value. Only the fields you send change; null clears one'),
      add_tags: names('Tag names to add'),
      remove_tags: names('Tag names to remove')
    },
    required: %w[number generation_number]
  ) { |session, input| writer(session).update_ticket(input[:number], input.except(:number)) }

  ADD_COMMENT = define(
    name: 'add_comment', title: 'Comment on a ticket', annotations: ADD,
    description: 'Write a comment on a ticket.',
    properties: { number: NUMBER, body: string('Comment (Markdown)') }, required: %w[number body]
  ) { |session, input| writer(session).create_comment(input[:number], input[:body]) }

  ALL = [
    LIST_PROJECTS, GET_PROJECT, SEARCH_TICKETS, GET_TICKET, GET_SPRINT, GET_TICKET_HISTORY, GET_VELOCITY,
    CREATE_TICKET, UPDATE_TICKET, ADD_COMMENT
  ].freeze
end
