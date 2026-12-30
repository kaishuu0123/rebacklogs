require 'rails_helper'

RSpec.describe 'Velocity', type: :request do
  let(:user) { create(:user) }
  let!(:project) { create(:project, ticket_prefix: 'VEL') }
  let!(:todo) { create(:project_ticket_status, project: project) }
  let!(:done) { create(:project_ticket_status, project: project, is_done: true) }

  before do
    Setting.installed = true
    group = create(:group)
    group.group_users.create!(user: user)
    project.group_projects.create!(group: group, role: :project_viewer)

    # 古い順に 6 本。完了したストーリーは 1, 2, ... 6 ポイント
    (1..6).each do |i|
      sprint = create(:sprint, project: project, title: "S#{i}", closed: true, created_at: (10 - i).days.ago)
      create(:story, project: project, sprint: sprint, project_ticket_status: done, point: i)
      create(:story, project: project, sprint: sprint, project_ticket_status: todo, point: 100)
    end
    create(:sprint, project: project, title: 'open')
  end

  it 'averages the finished points of the last five closed sprints, oldest first on the screen' do
    sign_in user

    get project_closed_sprints_api_path(project, format: :json)

    velocity = response.parsed_body['velocity']
    expect(velocity['average']).to eq(4.0)
    expect(velocity['sprints'].pluck('title', 'points')).to eq([['S2', 2.0], ['S3', 3.0], ['S4', 4.0], ['S5', 5.0], ['S6', 6.0]])
  end

  it 'gives every closed sprint over the API, newest first' do
    token = AccessToken.issue(user: user, name: 'spec', expiry: '30', abilities: %w[projects:read tickets:read], all_projects: true).token

    get '/api/v1/projects/VEL/velocity', headers: { 'Authorization' => "Bearer #{token}" }

    body = response.parsed_body
    expect(body.values_at('average', 'average_of')).to eq([4.0, 5])
    expect(body['sprints'].pluck('name', 'done_points').first(2)).to eq([['S6', 6.0], ['S5', 5.0]])
    expect(body['sprints'].size).to eq(6)
  end
end
