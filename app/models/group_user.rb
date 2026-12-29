# == Schema Information
#
# Table name: group_users
#
#  id         :bigint           not null, primary key
#  role       :integer          default("group_member"), not null
#  created_at :datetime         not null
#  updated_at :datetime         not null
#  group_id   :bigint
#  user_id    :bigint
#
# Indexes
#
#  index_group_users_on_group_id              (group_id)
#  index_group_users_on_group_id_and_user_id  (group_id,user_id) UNIQUE
#  index_group_users_on_user_id               (user_id)
#
# Foreign Keys
#
#  fk_rails_...  (group_id => groups.id)
#  fk_rails_...  (user_id => users.id)
#

class GroupUser < ApplicationRecord
  belongs_to :user
  belongs_to :group

  enum :role, { group_member: 10, group_admin: 20 }

  validates :user_id, uniqueness: { scope: :group_id }
  validate :personal_group_is_for_its_owner, on: :create
  validate :keep_a_group_admin, on: :update, if: -> { role_changed? && !group_admin? }

  # 管理する人がいないグループは作らない。最初の 1 人はグループ管理者にする
  before_create -> { self.role = :group_admin unless GroupUser.group_admin.exists?(group_id: group_id) }
  before_destroy -> { throw :abort unless keep_a_group_admin }, unless: :destroyed_by_association

  private

  def personal_group_is_for_its_owner
    errors.add(:user, :invalid) if group&.personal? && group.personal_user_id != user_id
  end

  def keep_a_group_admin
    return true unless GroupUser.group_admin.exists?(id: id)
    return true if GroupUser.group_admin.where(group_id: group_id).where.not(id: id).exists?

    errors.add(:base, I18n.t('message.last_group_admin'))
    false
  end
end
