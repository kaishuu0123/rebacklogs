# == Schema Information
#
# Table name: group_projects
#
#  id         :bigint           not null, primary key
#  role       :integer          default("project_member"), not null
#  created_at :datetime         not null
#  updated_at :datetime         not null
#  group_id   :bigint           not null
#  project_id :bigint           not null
#
# Indexes
#
#  index_group_projects_on_group_id                 (group_id)
#  index_group_projects_on_group_id_and_project_id  (group_id,project_id) UNIQUE
#  index_group_projects_on_project_id               (project_id)
#
# Foreign Keys
#
#  fk_rails_...  (group_id => groups.id)
#  fk_rails_...  (project_id => projects.id)
#

class GroupProject < ApplicationRecord
  belongs_to :group
  belongs_to :project

  enum :role, { project_viewer: 10, project_member: 20, project_admin: 30 }

  validates :group_id, uniqueness: { scope: :project_id }
  validate :keep_a_project_admin, on: :update, if: -> { role_changed? && !project_admin? }

  before_destroy -> { throw :abort unless keep_a_project_admin }, unless: :destroyed_by_association

  # このプロジェクトを管理できる人がいる、ほかの紐付け
  def other_admin_links
    GroupProject.project_admin.where(project_id: project_id).where.not(id: id).joins(group: :group_users)
  end

  # この紐付けを外すと、プロジェクトを管理できる人がいなくなるか
  def last_admin?
    GroupProject.project_admin.joins(group: :group_users).exists?(id: id) && !other_admin_links.exists?
  end

  private

  def keep_a_project_admin
    return true unless last_admin?

    errors.add(:base, I18n.t('message.last_project_admin'))
    false
  end
end
