# == Schema Information
#
# Table name: users
#
#  id                     :bigint           not null, primary key
#  deleted_at             :datetime
#  deleted_username       :string
#  email                  :string           default(""), not null
#  encrypted_password     :string           default(""), not null
#  pending_approval       :boolean          default(FALSE), not null
#  remember_created_at    :datetime
#  reset_password_sent_at :datetime
#  reset_password_token   :string
#  suspended_at           :datetime
#  username               :string
#  created_at             :datetime         not null
#  updated_at             :datetime         not null
#
# Indexes
#
#  index_users_on_email                 (email) UNIQUE
#  index_users_on_reset_password_token  (reset_password_token) UNIQUE
#  index_users_on_username              (username) UNIQUE
#
FactoryBot.define do
  factory :user do
    sequence(:username) { |n| "user#{n}" }
    sequence(:email)    { |n| "user#{n}@example.com" }
    password { 'password123' }
    password_confirmation { 'password123' }
    skip_create_default_group { false }
  end

  factory :admin_user, parent: :user do
    after(:create) { |u| u.add_role(:system_admin) }
  end
end
