# タスクに、別のプロジェクトのスプリントやカテゴリを指定できていた。残っていれば外す。
# 残ったままだと、指された側のプロジェクトを削除できない
class DetachOtherProjectReferences < ActiveRecord::Migration[8.0]
  def up
    { 'sprint_id' => 'sprints', 'project_ticket_category_id' => 'project_ticket_categories' }.each do |column, table|
      execute <<~SQL
        UPDATE tickets SET #{column} = NULL
        FROM #{table}
        WHERE tickets.#{column} = #{table}.id AND #{table}.project_id IS DISTINCT FROM tickets.project_id
      SQL
    end
  end

  # 外した指定は戻さない
  def down
  end
end
