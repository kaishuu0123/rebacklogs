# 役割の名前を、頭の語を略さない形にする。ユーザーとの紐付けは ID なので触らない
class RenameRoles < ActiveRecord::Migration[8.0]
  NAMES = { 'admin' => 'system_admin', 'developer' => 'system_member' }.freeze

  def up
    NAMES.each { |from, to| rename(from, to) }
  end

  def down
    NAMES.each { |to, from| rename(from, to) }
  end

  private

  def rename(from, to)
    execute "UPDATE roles SET name = #{quote(to)} WHERE name = #{quote(from)} AND resource_type IS NULL"
  end
end
