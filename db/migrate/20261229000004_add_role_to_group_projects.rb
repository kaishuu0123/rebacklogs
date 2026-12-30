# プロジェクトの役割。project_viewer = 10, project_member = 20, project_admin = 30
class AddRoleToGroupProjects < ActiveRecord::Migration[8.0]
  def up
    add_column :group_projects, :role, :integer
    # いまある行はすべて管理者にして、上げた直後はだれの権限も変わらないようにする
    execute 'UPDATE group_projects SET role = 30'
    change_column_default :group_projects, :role, 20
    change_column_null :group_projects, :role, false
  end

  def down
    remove_column :group_projects, :role
  end
end
