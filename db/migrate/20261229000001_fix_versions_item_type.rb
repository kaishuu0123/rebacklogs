# create_versions の書き方の誤りで、{:null=>false} という名前の列ができていた
class FixVersionsItemType < ActiveRecord::Migration[8.0]
  def change
    remove_column :versions, '{:null=>false}', :string
    change_column_null :versions, :item_type, false
  end
end
