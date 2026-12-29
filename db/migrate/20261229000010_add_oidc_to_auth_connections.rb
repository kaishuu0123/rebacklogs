# OpenID Connect の接続で使う値
class AddOidcToAuthConnections < ActiveRecord::Migration[8.0]
  def change
    # 種類ごとに違う値(発行元、スコープ、ボタンの名前、ログインできる人の条件)
    add_column :auth_connections, :settings, :jsonb, null: false, default: {}
    # IdP がメールの確認を返さなくても、確認済みとして扱う
    add_column :auth_connections, :trust_unverified_email, :boolean, null: false, default: false
  end
end
