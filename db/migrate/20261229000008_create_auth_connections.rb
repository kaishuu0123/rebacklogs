# 外部ログインの接続。種類ごとに 1 行まで
class CreateAuthConnections < ActiveRecord::Migration[8.0]
  def change
    create_table :auth_connections do |t|
      t.string :kind, null: false, index: { unique: true }
      t.boolean :enabled, null: false, default: true
      t.string :client_id
      # 暗号化して持つ
      t.text :client_secret
      t.timestamps
    end
  end
end
