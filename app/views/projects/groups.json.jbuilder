json.array! @links do |link|
  json.partial! 'groups/group', group: link.group
  json.role link.role
  json.is_me link.group.personal_user_id == current_user.id
end
