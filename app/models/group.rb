# == Schema Information
#
# Table name: groups
#
#  id               :bigint           not null, primary key
#  name             :string           not null
#  created_at       :datetime         not null
#  updated_at       :datetime         not null
#  personal_user_id :bigint
#
# Indexes
#
#  index_groups_on_personal_user_id  (personal_user_id) UNIQUE
#
# Foreign Keys
#
#  fk_rails_...  (personal_user_id => users.id)
#

class Group < ApplicationRecord
  # 個人グループは持ち主 1 人だけ。持ち主のアカウントと一緒に消える
  belongs_to :personal_user, optional: true, class_name: 'User'

  # 紐付けを消す前に確かめる
  before_destroy :keep_projects_administrable, prepend: true, unless: :destroyed_by_association

  has_many :group_users, dependent: :destroy
  has_many :users, through: :group_users

  has_many :group_projects, dependent: :destroy
  has_many :projects, through: :group_projects

  validates :name, presence: true

  accepts_nested_attributes_for :group_users

  def personal?
    personal_user_id.present?
  end

  def group_image_url
    InitialAvatar.avatar_data_uri(name.chars.first, size: 64)
  end

  private

  def keep_projects_administrable
    if personal?
      errors.add(:base, I18n.t('message.cannot_delete_personal_group'))
      throw :abort
    end
    return unless group_projects.any?(&:last_admin?)

    errors.add(:base, I18n.t('message.last_project_admin'))
    throw :abort
  end
end
