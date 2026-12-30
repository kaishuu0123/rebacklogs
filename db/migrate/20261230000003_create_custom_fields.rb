class CreateCustomFields < ActiveRecord::Migration[8.0]
  def change
    create_table :custom_fields do |t|
      t.references :project, null: false, foreign_key: true
      t.string :title, null: false
      t.string :field_type, null: false
      t.string :options, array: true, null: false, default: []
      t.integer :sort_order, null: false, default: 0
      t.timestamps
    end

    # 値は { フィールドの id => 文字列 }。チケットの列にしておくと、履歴とバージョン番号がそのまま効く
    add_column :tickets, :custom_values, :jsonb, null: false, default: {}
  end
end
