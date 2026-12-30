# SAML の要求の番号と、受け取ったアサーションの番号
class CreateSamlMessages < ActiveRecord::Migration[8.0]
  def change
    create_table :saml_messages do |t|
      t.string :key, null: false, index: { unique: true }
      t.datetime :expires_at, null: false
    end
  end
end
