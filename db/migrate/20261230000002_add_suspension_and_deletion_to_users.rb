class AddSuspensionAndDeletionToUsers < ActiveRecord::Migration[8.0]
  def change
    add_column :users, :suspended_at, :datetime
    add_column :users, :deleted_at, :datetime
    # 削除した人の元の名前。管理者だけが見られる
    add_column :users, :deleted_username, :string
  end
end
