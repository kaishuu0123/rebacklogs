# == Schema Information
#
# Table name: tickets
#
#  id                         :bigint           not null, primary key
#  body                       :text
#  custom_values              :jsonb            not null
#  generation_number          :integer          default(0), not null
#  is_done                    :boolean          default(FALSE)
#  point                      :float
#  sort_order                 :integer
#  ticket_number              :integer
#  title                      :string
#  type                       :string
#  created_at                 :datetime         not null
#  updated_at                 :datetime         not null
#  assignee_id                :bigint
#  project_id                 :bigint
#  project_ticket_category_id :bigint
#  project_ticket_status_id   :bigint
#  sprint_id                  :bigint
#  ticket_id                  :bigint
#
# Indexes
#
#  index_tickets_on_assignee_id                 (assignee_id)
#  index_tickets_on_project_id                  (project_id)
#  index_tickets_on_project_ticket_category_id  (project_ticket_category_id)
#  index_tickets_on_project_ticket_status_id    (project_ticket_status_id)
#  index_tickets_on_sprint_id                   (sprint_id)
#  index_tickets_on_ticket_id                   (ticket_id)
#
# Foreign Keys
#
#  fk_rails_...  (assignee_id => users.id)
#  fk_rails_...  (project_id => projects.id)
#  fk_rails_...  (project_ticket_category_id => project_ticket_categories.id)
#  fk_rails_...  (project_ticket_status_id => project_ticket_statuses.id)
#  fk_rails_...  (sprint_id => sprints.id)
#  fk_rails_...  (ticket_id => tickets.id)
#

class Story < Ticket
  include Broadcastable

  belongs_to :sprint, optional: true
  belongs_to :project_ticket_category, optional: true

  has_many :tasks, -> { order(sort_order: :asc) }, foreign_key: :ticket_id, dependent: :restrict_with_error

  validate -> { validate_same_project(:sprint, sprint) }, if: :will_save_change_to_sprint_id?
  validate -> { validate_same_project(:project_ticket_category, project_ticket_category) },
           if: :will_save_change_to_project_ticket_category_id?

  ranks :row_order, column: :sort_order, with_same: [:project_id, :sprint_id]

  after_touch :save_is_done

  # Ticket の before_validation からも呼ばれるため、ここでは代入だけにする
  # (保存すると検証の途中でレコードが書き込まれ、検証が効かなくなる)
  def update_is_done
    self.is_done = project_ticket_status.is_done || (tasks.all?(&:is_done) && tasks.count > 0)
  end

  private

  # 変わらないときは保存しない(中身のない履歴が残るため)
  def save_is_done
    update_is_done
    save(validate: false) if is_done_changed?
  end
end
