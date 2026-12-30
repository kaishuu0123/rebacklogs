# 条件で絞ったチケット。条件は AND だけ
class Api::TicketSearch
  PER_PAGE = 50
  STATES = %w[open done all].freeze
  FILTERS = %i[project type state status category assignee sprint tag q page].freeze
  # { 名前か ID => 値 }。値が同じものに絞る
  CUSTOM = :custom_fields

  def initialize(session, filters)
    @session = session
    given = filters.to_h.symbolize_keys
    @filters = given.slice(*FILTERS).compact_blank.transform_values(&:to_s)
    @custom = given[CUSTOM].respond_to?(:to_h) ? given[CUSTOM].to_h : {}
  end

  def call
    session.require!('tickets:read')
    scope = Ticket.where(project_id: project_ids)
    %i[type state status category assignee sprint tag q].each { |name| scope = send("by_#{name}", scope) }
    scope = by_custom_fields(scope)
    page = [filters[:page].to_i, 1].max
    total = scope.count
    tickets = scope.includes(:project, :project_ticket_status, :assignee)
                   .order(created_at: :desc, id: :desc).offset((page - 1) * PER_PAGE).limit(PER_PAGE)

    { total: total, page: page, per_page: PER_PAGE, tickets: tickets.map { |ticket| Api::Presenter.ticket_summary(ticket) } }
  end

  private

  attr_reader :session, :filters, :custom

  def project_ids
    @project_ids ||= filters[:project] ? [session.project!(filters[:project]).id] : session.projects.pluck(:id)
  end

  def by_type(scope)
    return scope unless filters[:type]

    types = { 'story' => 'Story', 'task' => 'Task' }
    scope.where(type: types.fetch(filters[:type]) { raise Api::Error.unknown_value('type', filters[:type], types.keys) })
  end

  # 指定がなければ、終わったものも返す。画面と違い、API は何で絞っているかを見せられない
  def by_state(scope)
    state = filters[:state] || 'all'
    raise Api::Error.unknown_value('state', state, STATES) unless STATES.include?(state)
    return scope if state == 'all'

    done = ProjectTicketStatus.where(project_id: project_ids, is_done: true).select(:id)
    state == 'done' ? scope.where(project_ticket_status_id: done) : scope.where.not(project_ticket_status_id: done)
  end

  def by_status(scope)
    by_reference(scope, :status, ProjectTicketStatus, :project_ticket_status_id)
  end

  # カテゴリはストーリーが持つ。タスクは親のカテゴリで絞る
  def by_category(scope)
    return scope unless filters[:category]

    ids = matching(ProjectTicketCategory.where(project_id: project_ids), :category, :title)
    stories = Story.where(project_ticket_category_id: ids)
    scope.where(id: stories.select(:id)).or(scope.where(ticket_id: stories.select(:id)))
  end

  def by_assignee(scope)
    case filters[:assignee]
    when nil then scope
    when 'me' then scope.where(assignee_id: session.user.id)
    when 'none' then scope.where(assignee_id: nil)
    else
      # 名前を打って人を探す道にならないように、見ているチケットの担当者からだけ選ぶ
      users = User.where(id: Ticket.where(project_id: project_ids).select(:assignee_id))
      scope.where(assignee_id: matching(users, :assignee, :username))
    end
  end

  # タスクの Sprint は、親のストーリーの Sprint
  def by_sprint(scope)
    return scope unless filters[:sprint]

    stories = Story.where(project_id: project_ids)
    stories = if filters[:sprint] == 'backlog'
                stories.where(sprint_id: nil)
              else
                stories.where(sprint_id: matching(Sprint.where(project_id: project_ids), :sprint, :title))
              end
    scope.where(id: stories.select(:id)).or(scope.where(ticket_id: stories.select(:id)))
  end

  def by_tag(scope)
    return scope unless filters[:tag]

    ids = matching(Tag.where(project_id: project_ids), :tag, :name)
    scope.where(id: TagTicket.where(tag_id: ids).select(:ticket_id))
  end

  def by_q(scope)
    return scope unless filters[:q]

    pattern = "%#{Ticket.sanitize_sql_like(filters[:q])}%"
    scope.where(Ticket.arel_table[:title].matches(pattern).or(Ticket.arel_table[:body].matches(pattern)))
  end

  # 同じ名前の項目がプロジェクトごとにあるので、当たるもののどれかで一致すればよい
  def by_custom_fields(scope)
    custom.reduce(scope) do |current, (name, value)|
      all = CustomField.where(project_id: project_ids).order(:sort_order, :id).to_a
      fields = all.select { |field| field.title.casecmp?(name.to_s) || field.id.to_s == name.to_s }
      raise Api::Error.unknown_value('custom_fields', name, all.map(&:title).uniq) if fields.empty?

      matches = fields.map do |field|
        Ticket.unscoped.where('tickets.custom_values ->> ? = ?', field.id.to_s, field.cast(value) || value.to_s)
               .where(project_id: field.project_id).select(:id)
      end
      current.where(matches.map { |ids| Ticket.arel_table[:id].in(ids.arel) }.reduce(:or))
    end
  end

  def by_reference(scope, name, model, column)
    return scope unless filters[name]

    scope.where(column => matching(model.where(project_id: project_ids), name, :title))
  end

  # ID か名前に当たるもの。なければ、選べる値を返す
  def matching(records, name, label)
    value = filters[name]
    ids = records.where(records.klass.arel_table[label].lower.eq(value.downcase)).pluck(:id)
    ids |= records.where(id: value.to_i).pluck(:id) if value.match?(/\A\d+\z/)
    raise Api::Error.unknown_value(name.to_s, value, records.distinct.pluck(label).first(50)) if ids.empty?

    ids
  end
end
