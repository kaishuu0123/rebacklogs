admins = group.group_users.select(&:group_admin?).map { |m| m.user.username }

json.id group.id
json.name group.name
json.image group.group_image_url
json.personal group.personal?
json.member_count group.group_users.size
json.admins admins
# このプロジェクトを管理する人にだけ返す画面で使うので、中身も出す
json.members group.group_users.map { |m| m.user.username } if local_assigns[:with_members] != false
