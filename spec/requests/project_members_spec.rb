require 'rails_helper'

RSpec.describe 'プロジェクトのメンバー', type: :request do
  let(:user) { create(:user) }
  let(:other) { create(:user) }
  let(:project) { create(:project) }
  let!(:mine) { project.group_projects.create!(group: user.personal_group, role: :project_admin) }
  let(:base) { "/projects/#{project.id}" }

  before { sign_in user }

  it '役割を選んで足し、あとから変えられる' do
    post "#{base}/add_group.json", params: { group_id: other.personal_group.id, role: 'project_viewer' }, as: :json
    expect(response).to have_http_status(:no_content)

    patch "#{base}/update_group/#{other.personal_group.id}.json", params: { role: 'project_admin' }, as: :json
    expect(project.group_projects.find_by!(group: other.personal_group)).to be_project_admin
  end

  it '知らない役割は受け付けない' do
    post "#{base}/add_group.json", params: { group_id: other.personal_group.id, role: 'owner' }, as: :json

    expect(response).to have_http_status(:bad_request)
    expect(project.group_projects.count).to eq(1)
  end

  it '一覧に役割と中身が出る' do
    team = create(:group).tap { |g| g.users << [user, other] }
    project.group_projects.create!(group: team, role: :project_member)

    get "#{base}/groups.json"

    expect(response.parsed_body.map { |r| r.slice('role', 'personal', 'is_me', 'member_count', 'admins') }).to eq(
      [{ 'role' => 'project_admin', 'personal' => true, 'is_me' => true, 'member_count' => 1, 'admins' => [user.username] },
       { 'role' => 'project_member', 'personal' => false, 'is_me' => false, 'member_count' => 2, 'admins' => [user.username] }]
    )
  end

  it '最後の管理者は、役割を下げられず、理由が返る' do
    patch "#{base}/update_group/#{user.personal_group.id}.json", params: { role: 'project_member' }, as: :json

    expect(response).to have_http_status(:unprocessable_content)
    expect(response.parsed_body['error']).to be_present
    expect(mine.reload).to be_project_admin
  end

  it 'メンバーは役割を変えられない' do
    mine.update_column(:role, GroupProject.roles[:project_member])

    patch "#{base}/update_group/#{user.personal_group.id}.json", params: { role: 'project_admin' }, as: :json

    expect(response).to have_http_status(:forbidden)
  end
end
