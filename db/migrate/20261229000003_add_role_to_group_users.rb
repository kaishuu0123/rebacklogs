# グループの中の役割。group_member = 10, group_admin = 20
class AddRoleToGroupUsers < ActiveRecord::Migration[8.0]
  def up
    add_column :group_users, :role, :integer
    # いまある行はすべて管理者にして、上げた直後はだれの権限も変わらないようにする
    execute 'UPDATE group_users SET role = 20'
    change_column_default :group_users, :role, 10
    change_column_null :group_users, :role, false
  end

  def down
    remove_column :group_users, :role
  end
end
