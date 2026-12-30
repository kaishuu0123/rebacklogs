# 書く操作。API のコントローラーと MCP の道具の両方が使う
# 入力は { 'title' => ... } の形。知らない項目は、黙って捨てずに断る
class Api::Writer
  CREATE_FIELDS = %w[project type title body status category assignee sprint points story tags tasks custom_fields].freeze
  TASK_FIELDS = %w[title body status assignee points custom_fields].freeze
  UPDATE_FIELDS = %w[title body status category assignee sprint points story position add_tags remove_tags generation_number custom_fields].freeze

  def initialize(session)
    @session = session
  end

  # ストーリーは、下のタスクも一緒に作れる。どれかが失敗したら、何も作らない
  def create_ticket(input)
    session.require!('tickets:write')
    input = check(input, CREATE_FIELDS)
    type = input.fetch('type', 'story')
    raise Api::Error.unknown_value('type', type, %w[story task]) unless %w[story task].include?(type)

    project = session.project!(required(input, 'project'))
    required(input, 'title')
    reject(input, type == 'story' ? %w[story] : %w[category sprint tasks], "a #{type}")

    recording do
      ticket = type == 'story' ? build_story(project, input) : build_task(project, input, parent_story(project, required(input, 'story')))
      save!(ticket)
      # 画面で作ったときと同じく、先頭に置く
      ticket.update!(row_order_position: :first)
      add_tags(ticket, input['tags'])
      Array(input['tasks']).each do |task_input|
        task_input = check(task_input, TASK_FIELDS)
        required(task_input, 'title')
        # ストーリーは読み直させる(作ったばかりのものは、タスクがないと覚えている)
        save!(build_task(project, task_input, Story.find(ticket.id)))
      end
      ticket
    end.then { |ticket| Api::Reader.new(session).written_ticket(ticket.id) }
  end

  # generation_number を送ると、そのバージョンのあとにだれかが変えていた場合は保存せず 409 を返す
  def update_ticket(number, input)
    session.require!('tickets:write')
    input = check(input, UPDATE_FIELDS)
    ticket = writable!(session.ticket!(number))
    reject(input, ticket.is_a?(Story) ? %w[story] : %w[category sprint], "a #{ticket.type.downcase}")

    recording do
      # バージョンを比べてから保存するまで、ほかの保存が割り込まないように行をロックする
      ticket.lock!
      conflict!(ticket, input['generation_number'])
      before_sprint = ticket.sprint_id
      assign(ticket, input)
      position = position_of(input)
      # Sprint を移すだけのときは、移った先の末尾に置く
      position ||= :last if ticket.sprint_id != before_sprint
      ticket.row_order_position = position if position
      save!(ticket)
      tags_changed = add_tags(ticket, input['add_tags']) | remove_tags(ticket, input['remove_tags'])
      # タグはバージョンを上げない。ほかの画面には知らせる
      ticket.touch if tags_changed
    end

    Api::Reader.new(session).written_ticket(ticket.id)
  end

  def create_comment(number, body)
    session.require!('comments:write')
    ticket = session.ticket!(number)
    writable_project!(ticket.project)
    comment = Comment.new(ticket: ticket, user: session.user, body: body.to_s)
    forbidden!('write comments') unless session.ability.can?(:create, comment)
    raise Api::Error.new(:unprocessable_content, 'invalid', 'body is required.') if comment.body.blank?

    recording { comment.save! }

    { id: comment.id, ticket: Api::Presenter.number(ticket), author: session.user.username, body: comment.body,
      created_at: comment.created_at }
  end

  private

  attr_reader :session

  def recording(&block)
    PaperTrail.request(whodunnit: session.user.id.to_s) { Ticket.transaction(&block) }
  end

  def check(input, fields)
    input = input.to_h.stringify_keys
    unknown = input.keys - fields
    return input if unknown.empty?

    raise Api::Error.new(:unprocessable_content, 'unknown_field', "Unknown field: #{unknown.join(', ')}.", choices: fields)
  end

  def required(input, name)
    input[name].presence || raise(Api::Error.new(:unprocessable_content, 'invalid', "#{name} is required.", field: name))
  end

  def reject(input, names, what)
    given = names & input.keys
    return if given.empty?

    raise Api::Error.new(:unprocessable_content, 'invalid', "#{given.join(', ')} cannot be set on #{what}. A task follows its story.")
  end

  def forbidden!(action)
    raise Api::Error.new(:forbidden, 'forbidden_by_role', "Your role in this project cannot #{action}.")
  end

  def writable_project!(project)
    return unless project.archived?

    raise Api::Error.new(:forbidden, 'project_archived', 'This project is archived, so it can only be read.')
  end

  def writable!(ticket)
    writable_project!(ticket.project)
    forbidden!('change tickets') unless session.ability.can?(:manage, ticket)
    ticket
  end

  def build_story(project, input)
    story = Story.new(project: project)
    writable!(story)
    assign(story, input)
    story.project_ticket_status ||= default_status(project)
    story
  end

  def build_task(project, input, story)
    task = Task.new(project: project, story_id: story.id)
    writable!(task)
    assign(task, input.except('story'))
    task.project_ticket_status ||= default_status(project)
    task
  end

  def default_status(project)
    project.project_ticket_statuses.order(:sort_order).first ||
      raise(Api::Error.new(:unprocessable_content, 'invalid', 'This project has no status. Add one in the project settings.'))
  end

  def parent_story(project, number)
    story = session.ticket!(number)
    return story if story.is_a?(Story) && story.project_id == project.id

    raise Api::Error.new(:unprocessable_content, 'invalid', "#{number} is not a story of #{project.ticket_prefix}.", field: 'story')
  end

  # 送られた項目だけを入れる。null は「外す」
  def assign(ticket, input)
    project = ticket.project
    ticket.title = required(input, 'title') if input.key?('title')
    ticket.body = input['body'] if input.key?('body')
    ticket.point = points(input['points']) if input.key?('points')
    if input.key?('status')
      ticket.project_ticket_status = pick(project.project_ticket_statuses.order(:sort_order), 'status', input['status'])
    end
    ticket.assignee = assignee(project, input['assignee']) if input.key?('assignee')
    if input.key?('category')
      ticket.project_ticket_category = none?(input['category']) ? nil : pick(project.project_ticket_categories.order(:sort_order), 'category', input['category'])
    end
    ticket.sprint = sprint(project, input['sprint']) if input.key?('sprint')
    ticket.merge_custom_values(custom_values(project, input['custom_fields'])) if input.key?('custom_fields')
    ticket.story = parent_story(project, input['story']) if input.key?('story') && ticket.persisted?
  end

  def none?(value)
    value.blank? || value.to_s.casecmp?('none')
  end

  # ID か名前で 1 件を選ぶ
  def pick(records, field, value, label = :title)
    list = records.to_a
    found = list.find { |record| record.public_send(label).to_s.casecmp?(value.to_s) } || list.find { |record| record.id.to_s == value.to_s }
    found || raise(Api::Error.unknown_value(field, value, list.map { |record| record.public_send(label) }))
  end

  def assignee(project, value)
    return if none?(value)
    return session.user if value.to_s == 'me'

    pick(project.users.order(:username), 'assignee', value, :username)
  end

  # 閉じた Sprint には移せない
  def sprint(project, value)
    return if value.blank? || value.to_s == 'backlog'

    pick(project.sprints.opening, 'sprint', value)
  end

  # { 名前か ID => 値 }。null か空で「消す」
  def custom_values(project, given)
    return {} if given.blank?

    unless given.respond_to?(:to_h)
      raise Api::Error.new(:unprocessable_content, 'invalid', 'custom_fields must be an object of field name and value.', field: 'custom_fields')
    end

    fields = project.custom_fields.order(:sort_order, :id)
    given.to_h.to_h do |name, value|
      field = pick(fields, 'custom_fields', name)
      next [field.id.to_s, ''] if value.to_s.strip.empty?

      [field.id.to_s, field.cast(value) || raise(Api::Error.unknown_value(field.title, value, expected(field)))]
    end
  end

  def expected(field)
    { 'text' => ["text up to #{CustomField::MAX_TEXT} characters"], 'number' => ['a number'], 'date' => ['a date, such as 2027-01-31'] }
      .fetch(field.field_type, field.options)
  end

  def points(value)
    return if value.blank?

    number = Float(value.to_s, exception: false)
    return number if number && number >= 0

    raise Api::Error.new(:unprocessable_content, 'invalid', 'points must be a number, 0 or more.', field: 'points')
  end

  # "top"、"bottom"、または上から数えた位置(0 が先頭)
  def position_of(input)
    return unless input.key?('position')

    value = input['position'].to_s
    return :first if value == 'top'
    return :last if value == 'bottom'
    return value.to_i if value.match?(/\A\d+\z/)

    raise Api::Error.unknown_value('position', input['position'], ['top', 'bottom', '0, 1, 2, ...'])
  end

  def add_tags(ticket, names)
    Array(names).map(&:to_s).compact_blank.map do |name|
      tag = Tag.find_or_create_by!(name: name, project_id: ticket.project_id)
      ticket.tag_tickets.find_or_create_by!(tag: tag)
    end.any?
  end

  def remove_tags(ticket, names)
    return false if names.blank?

    tags = Tag.where(name: Array(names), project_id: ticket.project_id)
    ticket.tag_tickets.where(tag: tags).destroy_all.any?
  end

  def save!(ticket)
    return if ticket.save

    raise Api::Error.new(:unprocessable_content, 'invalid', ticket.errors.full_messages.to_sentence, errors: ticket.errors.to_hash)
  end

  def conflict!(ticket, generation)
    return if generation.blank? || generation.to_s == ticket.generation_number.to_s

    changes = ticket.changes_since_generation(generation.to_i)
    raise Api::Error.new(
      :conflict, 'conflict',
      'The ticket was changed after the version you read. Read it again, then send your change with the new generation_number.',
      generation_number: ticket.generation_number,
      changes: changes && Api::TicketHistory.new(ticket).describe(changes)
    )
  end
end
