require 'rails_helper'

RSpec.describe 'API v1: reading', type: :request do
  let(:user) { create(:user) }
  let!(:project) { create(:project, ticket_prefix: 'API') }
  let!(:status) { create(:project_ticket_status, project: project, title: 'Todo') }
  let!(:done) { create(:project_ticket_status, project: project, title: 'Done', is_done: true) }
  let!(:sprint) { create(:sprint, project: project, title: 'Sprint 1') }
  let!(:story) do
    create(:story, project: project, project_ticket_status: status, sprint: sprint, title: 'Sign in', point: 3, assignee: user)
  end
  let!(:finished) { create(:story, project: project, project_ticket_status: done, title: 'Old work') }
  # 作ったばかりのストーリーは「タスクなし」を覚えているので、読み直したものにぶら下げる
  let!(:task) { create(:task, project: project, story: Story.find(story.id), project_ticket_status: status, title: 'Write the form') }
  let(:abilities) { %w[projects:read tickets:read] }
  let(:token) { issue(user) }

  before { join(user, :project_member) }

  def join(member, role)
    group = create(:group)
    group.group_users.create!(user: member)
    project.group_projects.create!(group: group, role: role)
  end

  def issue(owner, **options)
    AccessToken.issue(user: owner, name: 'spec', expiry: '30', abilities: abilities, all_projects: true, **options).token
  end

  def api(path, headers: { 'Authorization' => "Bearer #{token}" }, **params)
    get "/api/v1/#{path}", params: params, headers: headers
    response.parsed_body
  end

  describe 'authentication' do
    it 'takes the token from either header, ignoring Basic authentication' do
      api 'projects', headers: { 'Authorization' => 'Basic Zm9vOmJhcg==', 'X-Rebacklogs-Token' => token }
      expect(response).to have_http_status(:ok)
    end

    it 'refuses a missing, wrong or cookie-only sign in' do
      api 'projects', headers: {}
      expect(response).to have_http_status(:unauthorized)
      api 'projects', headers: { 'Authorization' => 'Bearer rbl_nope' }
      expect(response).to have_http_status(:unauthorized)
      sign_in user
      api 'projects', headers: {}
      expect(response).to have_http_status(:unauthorized)
    end
  end

  describe 'what a token can reach' do
    let(:abilities) { %w[projects:read] }

    it 'names the ability it lacks' do
      body = api('tickets')

      expect(response).to have_http_status(:forbidden)
      expect(body['required']).to eq(['tickets:read'])
    end
  end

  it 'hides projects outside the token or the role' do
    other = create(:project, ticket_prefix: 'SEC')
    create(:story, project: other, project_ticket_status: create(:project_ticket_status, project: other))

    expect(api('projects')['projects'].pluck('prefix')).to eq(['API'])
    api 'tickets/SEC-1'
    expect(response).to have_http_status(:not_found)

    limited = issue(user, all_projects: false, project_ids: [other.id])
    expect(api('projects', headers: { 'Authorization' => "Bearer #{limited}" })['projects']).to eq([])
    api "tickets/API-#{story.ticket_number}", headers: { 'Authorization' => "Bearer #{limited}" }
    expect(response).to have_http_status(:not_found)
  end

  it 'lists the values that can be chosen in a project' do
    body = api('projects/API')

    expect(body['statuses'].map { |s| [s['name'], s['done']] }).to contain_exactly(['Todo', false], ['Done', true])
    expect(body['members'].pluck('name')).to eq([user.username])
    expect(body['open_sprints'].pluck('name')).to eq(['Sprint 1'])
  end

  it 'does not list members to someone who only looks at a public project' do
    project.update!(is_public: true)
    visitor = issue(create(:user))

    body = api('projects/API', headers: { 'Authorization' => "Bearer #{visitor}" })

    expect(body['members']).to eq([])
  end

  it 'lists sprints newest first, closed ones too unless asked' do
    create(:sprint, project: project, title: 'Sprint 0', closed: true, created_at: 1.week.ago)
    names = ->(query = {}) { api('projects/API/sprints', **query)['sprints'].pluck('name') }

    expect(names.call).to eq(['Sprint 1', 'Sprint 0'])
    expect(names.call(closed: false)).to eq(['Sprint 1'])
    expect(names.call(closed: true)).to eq(['Sprint 0'])
  end

  describe 'searching tickets' do
    def titles(**filters)
      api('tickets', **filters)['tickets'].pluck('title')
    end

    it 'includes finished ones unless asked to leave them out' do
      expect(titles).to contain_exactly('Sign in', 'Write the form', 'Old work')
      expect(titles(state: 'open')).to contain_exactly('Sign in', 'Write the form')
      expect(titles(state: 'done')).to eq(['Old work'])
      expect(titles(status: 'done')).to eq(['Old work'])
      expect(titles(status: done.id)).to eq(['Old work'])
    end

    it 'returns the newest first' do
      expect(titles).to eq(['Write the form', 'Old work', 'Sign in'])
    end

    it 'filters by several conditions at once' do
      expect(titles(sprint: 'Sprint 1', type: 'task')).to eq(['Write the form'])
      expect(titles(assignee: 'me')).to eq(['Sign in'])
      expect(titles(q: 'form')).to eq(['Write the form'])
      expect(titles(sprint: 'backlog')).to eq(['Old work'])
    end

    it 'answers a mistyped value with the choices' do
      body = api('tickets', status: 'Doing')

      expect(response).to have_http_status(:unprocessable_content)
      expect(body['choices']).to contain_exactly('Todo', 'Done')
    end
  end

  it 'reads a ticket with its tasks and comments' do
    Comment.create!(ticket: story, user: user, body: 'Looks good')

    body = api("tickets/API-#{story.ticket_number}")

    expect(body).to include('title' => 'Sign in', 'points' => 3.0, 'generation_number' => story.reload.generation_number)
    expect(body['status']).to eq('id' => status.id, 'name' => 'Todo')
    expect(body['tasks'].pluck('title')).to eq(['Write the form'])
    expect(body['comments'].pluck('body')).to eq(['Looks good'])
  end

  it 'tells who changed what' do
    PaperTrail.request(whodunnit: user.id.to_s) { story.update!(title: 'Sign in with email', project_ticket_status: done) }

    entry = api("tickets/API-#{story.ticket_number}/history")['history'].last

    expect(entry['by']).to eq(user.username)
    expect(entry['changes']).to include(
      { 'field' => 'title', 'before' => 'Sign in', 'after' => 'Sign in with email' },
      { 'field' => 'status', 'before' => { 'id' => status.id, 'name' => 'Todo' }, 'after' => { 'id' => done.id, 'name' => 'Done' } }
    )
  end

  it 'reads a sprint with its progress' do
    body = api("sprints/#{sprint.id}")

    expect(body['progress']).to eq('stories' => 1, 'done_stories' => 0, 'points' => 3.0, 'done_points' => 0.0)
    expect(body['stories'].first['tasks'].pluck('title')).to eq(['Write the form'])
  end
end
