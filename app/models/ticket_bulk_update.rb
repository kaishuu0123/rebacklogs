# 一覧で選んだチケットを、まとめて変える。全部変えられるときだけ変える
class TicketBulkUpdate
  Conflict = Class.new(StandardError) do
    attr_reader :numbers

    def initialize(numbers)
      @numbers = numbers
      super('conflict')
    end
  end
  Invalid = Class.new(StandardError)

  FIELDS = %w[sprint_id project_ticket_status_id assignee_id].freeze

  # generations は { id => 画面で見ていたバージョン }。changes は FIELDS のうち 1 つ以上
  def initialize(project, generations, changes)
    @project = project
    @generations = generations
    @changes = changes
  end

  def tickets
    @tickets ||= Ticket.where(project_id: project.id, id: generations.keys).to_a.tap do |found|
      raise Invalid, 'no_tickets' if found.empty? || found.size != generations.size
      raise Invalid, 'too_many' if found.size > TicketFilter::PER_PAGE
    end
  end

  def call
    validate!
    Ticket.transaction do
      locked = Ticket.where(id: tickets.map(&:id)).order(:id).lock.to_a
      outdated = locked.reject { |ticket| ticket.generation_number == generations[ticket.id] }
      raise Conflict.new(outdated.map(&:ticket_number_with_ticket_prefix)) if outdated.any?

      # タスクを先に変える。ストーリーの完了はタスクから決まるため。移すストーリーは今の並びを保つ
      locked.sort_by { |ticket| [ticket.is_a?(Task) ? 0 : 1, ticket.sort_order.to_i] }.each { |ticket| apply(ticket.id) }
    end
    tickets.size
  end

  private

  attr_reader :project, :generations, :changes

  def validate!
    raise Invalid, 'no_change' if changes.empty?

    if changes.key?('sprint_id')
      raise Invalid, 'tasks_cannot_move' if tickets.any?(Task)
      raise Invalid, 'unknown_sprint' if changes['sprint_id'].present? && !project.sprints.opening.exists?(id: changes['sprint_id'])
    end
    if changes.key?('project_ticket_status_id') && !project.project_ticket_statuses.exists?(id: changes['project_ticket_status_id'])
      raise Invalid, 'unknown_status'
    end
    return if changes['assignee_id'].blank? || project.users.map(&:id).include?(changes['assignee_id'].to_i)

    raise Invalid, 'unknown_assignee'
  end

  # ほかのチケットの保存で変わることがあるので、読み直してから入れる
  def apply(id)
    ticket = Ticket.find(id)
    moved = changes.key?('sprint_id') && ticket.sprint_id != changes['sprint_id'].presence&.to_i
    ticket.assign_attributes(changes.transform_values(&:presence))
    # 移した先では末尾に置く
    ticket.row_order_position = :last if moved
    raise Invalid, ticket.errors.full_messages.to_sentence unless ticket.save
  end
end
