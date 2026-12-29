# 招待リンク。トークンはそのまま持たず、ハッシュだけを持つ
class CreateInvitations < ActiveRecord::Migration[8.0]
  def change
    create_table :invitations do |t|
      t.string :token_digest, null: false, index: { unique: true }
      t.datetime :expires_at, null: false
      t.datetime :used_at
      t.references :created_by, foreign_key: { to_table: :users, on_delete: :nullify }
      t.references :user, foreign_key: { on_delete: :nullify }
      t.timestamps
    end
  end
end
