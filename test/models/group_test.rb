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

require 'test_helper'

class GroupTest < ActiveSupport::TestCase
  # test "the truth" do
  #   assert true
  # end
end
