# 接続ごとの、初めて来た人の扱いと、メールでの紐づけ
class AddPoliciesToAuthConnections < ActiveRecord::Migration[8.0]
  def change
    # 空のときは、値の出どころで決まる(AuthConnection#policy)
    add_column :auth_connections, :new_user_policy, :string
    add_column :auth_connections, :link_by_email, :boolean, null: false, default: false
  end
end
