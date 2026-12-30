require 'rails_helper'
require Rails.root.join('db/migrate/20261229000002_rename_roles')

RSpec.describe RenameRoles do
  it '役割の名前だけを変え、ユーザーとの紐付けは保つ。戻せる' do
    Role.delete_all
    user = create(:user)
    user.roles = [Role.create!(name: 'admin'), Role.create!(name: 'developer')]
    migration = described_class.new.tap { |m| m.verbose = false }

    migration.up
    expect(user.roles.reload.map(&:name)).to contain_exactly('system_admin', 'system_member')

    migration.down
    expect(user.roles.reload.map(&:name)).to contain_exactly('admin', 'developer')
  end
end
