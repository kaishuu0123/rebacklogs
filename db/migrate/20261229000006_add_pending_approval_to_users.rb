# 承認制で登録して、まだ承認されていないユーザー
class AddPendingApprovalToUsers < ActiveRecord::Migration[8.0]
  def change
    add_column :users, :pending_approval, :boolean, null: false, default: false
  end
end
