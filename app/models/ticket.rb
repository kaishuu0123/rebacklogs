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

class Ticket < ApplicationRecord
  include RankedModel
  # touch では履歴を作らない(中身のない行が増えるため)
  has_paper_trail on: %i[create update destroy]
  include GenerationNumbered

  belongs_to :project
  belongs_to :assignee, optional: true, class_name: 'User'
  belongs_to :project_ticket_status
  # タスクも列を持つので、ここで定義して、同じプロジェクトのものかを確かめる
  belongs_to :sprint, optional: true
  belongs_to :project_ticket_category, optional: true
  acts_as_sequenced scope: :project_id, column: :ticket_number
  has_many :comments, dependent: :destroy
  has_many :tag_tickets, inverse_of: :ticket, dependent: :destroy
  has_many :tags, through: :tag_tickets
  has_many_attached :files

  before_validation :update_is_done, if: :will_save_change_to_project_ticket_status_id?

  attribute :ticket_number_with_ticket_prefix

  # 関連先は同じプロジェクトのものに限る(既存データを壊さないよう、変更時のみ検証する)
  validate :project_ticket_status_in_same_project, if: :will_save_change_to_project_ticket_status_id?

  validate -> { validate_same_project(:sprint, sprint) }, if: :will_save_change_to_sprint_id?
  validate -> { validate_same_project(:project_ticket_category, project_ticket_category) },
           if: :will_save_change_to_project_ticket_category_id?

  validate :custom_values_match_their_fields, if: :will_save_change_to_custom_values?

  # PaperTrail の記録には、JSON の文字列で残る。列がなかった頃の記録は nil
  def self.custom_values_from_history(value)
    value.is_a?(String) ? JSON.parse(value) : value.to_h
  end

  # 送られた項目だけを入れ替える。空は「消す」
  def merge_custom_values(values)
    values = values.to_h.stringify_keys.transform_values { |value| value.to_s.strip }
    self.custom_values = custom_values.merge(values).reject { |_, value| value.blank? }
  end

  def ticket_number_with_ticket_prefix
    "#{project.ticket_prefix}-#{ticket_number}"
  end

  def created_user_by
    user_of_version(versions.reorder(:created_at).find_by(event: 'create'))
  end

  def last_updated_user_by
    user_of_version(versions.reorder(created_at: :desc).find_by(event: 'update'))
  end

  def update_is_done
    self.is_done = project_ticket_status.is_done
  end

  private

  # 履歴がない、またはユーザーが記録されていない場合は nil
  def user_of_version(version)
    User.find_by(id: version.whodunnit) if version&.whodunnit
  end

  # 変わった項目だけ確かめる(選べる値を減らしても、前からの値はそのまま残せる)
  def custom_values_match_their_fields
    changed = custom_values.reject { |key, value| custom_values_in_database&.dig(key) == value }
    return if changed.empty?

    fields = CustomField.where(project_id: project_id, id: changed.keys).index_by { |field| field.id.to_s }
    changed.each do |key, value|
      field = fields[key]
      cast = field&.cast(value)
      next errors.add(:custom_values, :invalid) unless cast

      custom_values[key] = cast
    end
  end

  def validate_same_project(attribute, record)
    errors.add(attribute, :invalid) if record && record.project_id != project_id
  end

  def project_ticket_status_in_same_project
    validate_same_project(:project_ticket_status, project_ticket_status)
  end
end
