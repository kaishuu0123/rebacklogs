json.array! @groups do |group|
  json.partial! 'groups/group', group: group, with_members: false
end
