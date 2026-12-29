# 個人のアクセストークン。値はそのまま持たず、ハッシュだけを持つ
class CreateAccessTokens < ActiveRecord::Migration[8.0]
  def change
    create_table :access_tokens do |t|
      t.references :user, null: false, foreign_key: { on_delete: :cascade }
      t.string :name, null: false
      t.string :token_digest, null: false, index: { unique: true }
      t.string :abilities, array: true, null: false, default: []
      # 絞ったプロジェクトが消えても「すべて」にならないように、範囲は別の列で持つ
      t.boolean :all_projects, null: false, default: true
      t.bigint :project_ids, array: true, null: false, default: []
      t.datetime :expires_at
      t.datetime :last_used_at
      t.timestamps
    end
  end
end
