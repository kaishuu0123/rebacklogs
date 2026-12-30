# 変更履歴。版には「変える前の状態」が残っているので、次の版(なければいまの値)と比べる
class Api::TicketHistory
  # 名前、参照先、表示する値
  FIELDS = {
    'title' => ['title'],
    'body' => ['body'],
    'point' => ['points'],
    'is_done' => ['done'],
    'project_ticket_status_id' => ['status', ProjectTicketStatus, :title],
    'project_ticket_category_id' => ['category', ProjectTicketCategory, :title],
    'assignee_id' => ['assignee', User, :username],
    'sprint_id' => ['sprint', Sprint, :title],
    'ticket_id' => ['story', Ticket, :title]
  }.freeze

  def initialize(ticket)
    @ticket = ticket
    @names = {}
  end

  def entries
    versions = @ticket.versions.reorder(:id).to_a
    users = User.where(id: versions.map(&:whodunnit)).to_h { |user| [user.id, user.username] }
    states = versions.map { |version| version.object.present? ? PaperTrail.serializer.load(version.object) : nil }

    versions.each_with_index.filter_map do |version, index|
      changes = version.event == 'update' ? changes_between(states[index], states[index + 1] || @ticket.attributes) : []
      next if version.event == 'update' && changes.empty?

      { at: version.created_at, by: users[version.whodunnit.to_i], event: version.event, changes: changes }
    end
  end

  # { 列 => [前, 後] } を、外向けの形にする
  def describe(changes)
    FIELDS.filter_map do |column, (name, model, label)|
      before, after = changes[column]
      next if before == after

      { field: name, before: value(before, model, label), after: value(after, model, label) }
    end
  end

  private

  def changes_between(before, after)
    return [] unless before

    describe(FIELDS.keys.index_with { |column| [before[column], after[column]] })
  end

  def value(raw, model, label)
    return raw unless model
    return if raw.nil?

    @names[[model, raw]] ||= { id: raw, name: model.find_by(id: raw)&.public_send(label) }
  end
end
