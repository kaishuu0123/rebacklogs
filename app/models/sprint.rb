# == Schema Information
#
# Table name: sprints
#
#  id             :bigint           not null, primary key
#  closed         :boolean          default(FALSE)
#  end_datetime   :datetime
#  start_datetime :datetime
#  title          :string
#  created_at     :datetime         not null
#  updated_at     :datetime         not null
#  project_id     :bigint
#
# Indexes
#
#  index_sprints_on_project_id  (project_id)
#
# Foreign Keys
#
#  fk_rails_...  (project_id => projects.id)
#

class Sprint < ApplicationRecord
  include Broadcastable

  belongs_to :project
  has_many :stories, -> { order(sort_order: :asc) }

  scope :opening, -> { where(closed: false) }
  scope :closed, -> { where(closed: true) }

  VELOCITY_SPRINTS = 5

  # 閉じた Sprint の、完了したストーリーのポイント。表示のたびに足す(統計用のデータは持たない)
  # 新しい順。average は直近 VELOCITY_SPRINTS 本の平均で、閉じた Sprint がなければ nil
  def self.velocity(project_id)
    sprints = closed.where(project_id: project_id).order(created_at: :desc, id: :desc).to_a
    done = Story.where(sprint_id: sprints.map(&:id), is_done: true).group(:sprint_id).sum(:point)
    rows = sprints.map { |sprint| [sprint, done.fetch(sprint.id, 0).to_f] }
    recent = rows.first(VELOCITY_SPRINTS)
    average = (recent.sum { |_, points| points } / recent.size).round(1) if recent.any?

    { average: average, sprints: rows }
  end
end
