require 'rails_helper'
require Rails.root.join('db/migrate/20261229000005_add_personal_user_to_groups')

RSpec.describe AddPersonalUserToGroups do
  it 'ユーザー名と同じ 1 人グループを個人グループにし、ない人には作る' do
    keeper = create(:user, username: 'keeper', skip_create_default_group: true)
    renamed = create(:user, username: 'renamed', skip_create_default_group: true)
    own = Group.create!(name: 'keeper').tap { |g| g.users << keeper }
    old = Group.create!(name: 'old-name').tap { |g| g.users << renamed }
    shared = Group.create!(name: 'renamed').tap { |g| g.users << [renamed, keeper] }

    migration = described_class.new.tap { |m| m.verbose = false }
    migration.down
    migration.up
    Group.reset_column_information

    expect(Group.find(own.id).personal_user_id).to eq(keeper.id)
    expect(Group.where(id: [old.id, shared.id]).pluck(:personal_user_id)).to eq([nil, nil])
    created = Group.find_by!(personal_user_id: renamed.id)
    expect(created.name).to eq('renamed')
    expect(created.group_users.map { |gu| [gu.user_id, gu.role] }).to eq([[renamed.id, 'group_admin']])
  end
end
