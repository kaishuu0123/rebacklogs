class CreateStorageServices < ActiveRecord::Migration[8.0]
  def change
    create_table :storage_services do |t|
      # active_storage_blobs.service_name に入る名前
      t.string :name, null: false
      t.string :kind, null: false
      t.jsonb :config, null: false, default: {}
      t.text :secret
      t.boolean :current, null: false, default: false

      t.timestamps
    end
    add_index :storage_services, :name, unique: true
  end
end
