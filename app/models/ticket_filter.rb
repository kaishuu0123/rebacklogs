# チケット一覧の絞り込み。条件は { field:, op:, values: } の並びで持つ。文字列の文法は持たない
# 画面の条件は AND だけ。内部は「OR のまとまりを AND でつなぐ」形にしてある
class TicketFilter
  PER_PAGE = 50
  # タスクの Sprint とカテゴリは、親のストーリーのもの
  SPRINT = "CASE WHEN tickets.type = 'Task' THEN parents.sprint_id ELSE tickets.sprint_id END".freeze
  CATEGORY = "CASE WHEN tickets.type = 'Task' THEN parents.project_ticket_category_id ELSE tickets.project_ticket_category_id END".freeze
  OPERATORS = {
    'title' => %w[contains], 'body' => %w[contains], 'type' => %w[in not_in], 'status' => %w[in not_in],
    'category' => %w[in not_in blank], 'assignee' => %w[in not_in blank], 'sprint' => %w[in not_in blank], 'tag' => %w[in not_in blank]
  }.freeze
  SORTS = {
    'number' => 'tickets.ticket_number', 'type' => 'tickets.type', 'title' => 'tickets.title',
    'category' => 'categories.sort_order', 'status' => 'statuses.sort_order', 'assignee' => 'users.username', 'sprint' => 'sprints.title'
  }.freeze
  MIN_TEXT = 2
  # カスタムフィールドは cf_<id>。型で使える条件が変わる
  CUSTOM_OPERATORS = {
    'text' => %w[contains blank], 'select' => %w[in not_in blank],
    'number' => %w[eq gte lte blank], 'date' => %w[eq gte lte blank]
  }.freeze

  Condition = Struct.new(:field, :op, :values)

  # params[:c] = { 'status' => { 'op' => 'not_in', 'v' => ['1'] } }
  def self.parse(params, project = nil)
    return [] unless params.respond_to?(:to_unsafe_h) || params.is_a?(Hash)

    hash = params.respond_to?(:to_unsafe_h) ? params.to_unsafe_h : params
    custom = project ? project.custom_fields.to_h { |f| ["cf_#{f.id}", CUSTOM_OPERATORS[f.field_type]] } : {}
    operators = OPERATORS.merge(custom)
    hash.filter_map do |field, row|
      next unless row.is_a?(Hash) && operators[field.to_s]&.include?(row['op'])

      Condition.new(field.to_s, row['op'], Array(row['v']).grep(String))
    end
  end

  def initialize(project, conditions, user)
    @project = project
    @conditions = conditions
    @user = user
  end

  # 次のページがあるかを知るために 1 件多く取る。総数は数えない
  def page(number, sort: 'number', direction: 'desc')
    number = [number.to_i, 1].max
    column = SORTS.fetch(sort.to_s, SORTS['number'])
    direction = direction.to_s == 'asc' ? 'ASC' : 'DESC'
    records = relation.order(Arel.sql("#{column} #{direction} NULLS LAST, tickets.ticket_number DESC"))
                      .offset((number - 1) * PER_PAGE).limit(PER_PAGE + 1).to_a

    { tickets: records.first(PER_PAGE), page: number, more: records.size > PER_PAGE }
  end

  def relation
    scope = Ticket.where(project_id: project.id)
                  .joins("LEFT OUTER JOIN tickets parents ON parents.id = tickets.ticket_id AND tickets.type = 'Task'")
                  .joins('LEFT OUTER JOIN project_ticket_statuses statuses ON statuses.id = tickets.project_ticket_status_id')
                  .joins("LEFT OUTER JOIN project_ticket_categories categories ON categories.id = (#{CATEGORY})")
                  .joins("LEFT OUTER JOIN sprints ON sprints.id = (#{SPRINT})")
                  .joins('LEFT OUTER JOIN users ON users.id = tickets.assignee_id')

    groups.reduce(scope) do |current, group|
      clauses = group.filter_map { |condition| clause(condition) }
      clauses.empty? ? current : current.where(clauses.reduce(:or))
    end
  end

  private

  attr_reader :project, :conditions, :user

  def groups
    conditions.map { |condition| [condition] }
  end

  # 値がまだ選ばれていない行は、絞らない(nil を返す)
  def clause(condition)
    case condition.field
    when 'title', 'body' then text(condition)
    when 'type' then choice(Ticket.arel_table[:type], condition, condition.values.filter_map { |v| { 'story' => 'Story', 'task' => 'Task' }[v] })
    when 'status' then choice(Ticket.arel_table[:project_ticket_status_id], condition, ids(condition))
    when 'category' then choice(Arel.sql("(#{CATEGORY})"), condition, ids(condition))
    when 'sprint' then choice(Arel.sql("(#{SPRINT})"), condition, ids(condition))
    when 'assignee' then choice(Ticket.arel_table[:assignee_id], condition, ids(condition))
    when 'tag' then tag(condition)
    else custom(condition)
    end
  end

  def custom(condition)
    field = custom_fields[condition.field]
    return unless field

    # id は整数なので、そのまま埋め込める
    sql = "(tickets.custom_values ->> '#{field.id.to_i}')"
    column = Arel.sql(sql)
    case condition.op
    when 'blank' then column.eq(nil)
    when 'contains' then contains(Arel::Nodes::Grouping.new(column), condition)
    when 'in', 'not_in' then choice(column, condition, condition.values)
    else compare(field, sql, condition)
    end
  end

  # 型に合わない値の行は、まだ選ばれていないのと同じに扱う
  def compare(field, sql, condition)
    value = field.cast(condition.values.first)
    return unless value

    column, operand = field.field_type == 'number' ? [Arel.sql("#{sql}::numeric"), BigDecimal(value)] : [Arel.sql(sql), value]
    column.public_send({ 'eq' => :eq, 'gte' => :gteq, 'lte' => :lteq }.fetch(condition.op), Arel::Nodes.build_quoted(operand))
  end

  def custom_fields
    @custom_fields ||= project.custom_fields.index_by { |field| "cf_#{field.id}" }
  end

  def contains(column, condition)
    word = condition.values.first.to_s.strip
    return if word.length < MIN_TEXT

    Arel::Nodes::Matches.new(column, Arel::Nodes.build_quoted("%#{Ticket.sanitize_sql_like(word)}%"))
  end

  def ids(condition)
    condition.values.filter_map { |v| v == 'me' && condition.field == 'assignee' ? user.id : Integer(v, 10, exception: false) }
  end

  def choice(column, condition, values)
    return column.eq(nil) if condition.op == 'blank'
    return if condition.values.empty?
    return column.in(values) if condition.op == 'in'

    # 「どれでもない」には、設定していないものも含める
    column.eq(nil).or(column.not_in(values))
  end

  def text(condition)
    word = condition.values.first.to_s.strip
    return if word.length < MIN_TEXT

    Ticket.arel_table[condition.field].matches("%#{Ticket.sanitize_sql_like(word)}%")
  end

  def tag(condition)
    tagged = TagTicket.arel_table
    id = Ticket.arel_table[:id]
    return id.not_in(tagged.project(tagged[:ticket_id])) if condition.op == 'blank'
    return if condition.values.empty?

    matching = tagged.project(tagged[:ticket_id]).where(tagged[:tag_id].in(ids(condition)))
    condition.op == 'in' ? id.in(matching) : id.not_in(matching)
  end
end
