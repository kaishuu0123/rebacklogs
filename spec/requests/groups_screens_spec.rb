require 'rails_helper'

RSpec.describe 'グループの画面', type: :request do
  let(:user) { create(:user) }
  let(:other) { create(:user) }
  let(:team) { create(:group, name: 'チーム').tap { |g| g.users << user } }

  before { sign_in user }

  it '作った人がグループ管理者になる' do
    post groups_path, params: { group: { name: '新しい' } }

    group = Group.find_by!(name: '新しい')
    expect(group.group_users.sole).to be_group_admin
    expect(response).to redirect_to(group_path(group))
  end

  it '一覧には、入っているグループだけが出る' do
    team
    create(:group, name: 'よその')

    get groups_path

    expect(response.body).to include('チーム', user.username)
    expect(response.body).not_to include('よその')
  end

  it 'ユーザー名で足し、役割を変え、外せる' do
    post members_group_path(team), params: { username: other.username.upcase }
    expect(team.group_users.find_by!(user: other)).to be_group_member

    patch member_group_path(team, user_id: other.id), params: { role: 'group_admin' }
    expect(team.group_users.find_by!(user: other)).to be_group_admin

    delete "#{members_group_path(team)}/#{other.id}"
    expect(team.users.reload).to contain_exactly(user)
  end

  it 'グループメンバーは中身を変えられないが、抜けられる' do
    team.users << other
    sign_in other

    patch group_path(team), params: { group: { name: '乗っ取り' } }
    delete "#{members_group_path(team)}/#{user.id}"
    delete group_path(team)
    expect(team.reload.name).to eq('チーム')
    expect(team.users).to contain_exactly(user, other)

    get group_path(team)
    expect(response).to have_http_status(:ok)

    delete "#{members_group_path(team)}/#{other.id}"
    expect(team.users.reload).to contain_exactly(user)
  end

  it '入っていないグループは開けない' do
    sign_in other

    get group_path(team)

    expect(response).to redirect_to(root_url)
  end

  it '個人グループは、システム管理者でも変えられない' do
    sign_in create(:admin_user)
    mine = user.personal_group

    patch group_path(mine), params: { group: { name: 'x' } }
    post members_group_path(mine), params: { username: other.username }
    delete group_path(mine)

    expect(mine.reload.name).to eq(user.username)
    expect(mine.users).to contain_exactly(user)
  end

  it '名前を変えられて、消せる' do
    patch group_path(team), params: { group: { name: '改名' } }
    expect(team.reload.name).to eq('改名')

    delete group_path(team)
    expect(Group.exists?(team.id)).to be false
  end
end
