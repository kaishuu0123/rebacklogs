# 個人グループの目印。メンバーが本人 1 人で、名前がユーザー名と同じグループを個人グループとする。
# 当てはまるものがないユーザーには新しく作る(ユーザー名が未定の人は、決まったときに作る)
class AddPersonalUserToGroups < ActiveRecord::Migration[8.0]
  def up
    add_reference :groups, :personal_user, foreign_key: { to_table: :users }, index: { unique: true }

    execute <<~SQL.squish
      UPDATE groups SET personal_user_id = found.user_id
      FROM (
        SELECT MIN(g.id) AS group_id, u.id AS user_id
        FROM groups g
        JOIN group_users gu ON gu.group_id = g.id
        JOIN users u ON u.id = gu.user_id AND u.username = g.name
        WHERE NOT EXISTS (SELECT 1 FROM group_users o WHERE o.group_id = g.id AND o.user_id <> u.id)
        GROUP BY u.id
      ) AS found
      WHERE groups.id = found.group_id
    SQL

    execute <<~SQL.squish
      WITH created AS (
        INSERT INTO groups (name, personal_user_id, created_at, updated_at)
        SELECT u.username, u.id, NOW(), NOW() FROM users u
        WHERE COALESCE(u.username, '') <> ''
          AND NOT EXISTS (SELECT 1 FROM groups g WHERE g.personal_user_id = u.id)
        RETURNING id, personal_user_id
      )
      INSERT INTO group_users (group_id, user_id, role, created_at, updated_at)
      SELECT id, personal_user_id, 20, NOW(), NOW() FROM created
    SQL
  end

  def down
    remove_reference :groups, :personal_user, foreign_key: { to_table: :users }
  end
end
