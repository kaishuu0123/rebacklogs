require 'rails_helper'

RSpec.describe 'API v1: writing', type: :request do
  let(:user) { create(:user) }
  let!(:project) { create(:project, ticket_prefix: 'API') }
  let!(:todo) { create(:project_ticket_status, project: project, title: 'Todo', sort_order: 1) }
  let!(:done) { create(:project_ticket_status, project: project, title: 'Done', is_done: true, sort_order: 2) }
  let!(:sprint) { create(:sprint, project: project, title: 'Sprint 1') }
  let(:role) { :project_member }
  let(:abilities) { %w[tickets:write comments:write] }
  let(:token) { AccessToken.issue(user: user, name: 'spec', expiry: '30', abilities: abilities, all_projects: true).token }

  before do
    group = create(:group)
    group.group_users.create!(user: user)
    project.group_projects.create!(group: group, role: role)
  end

  def send_json(method, path, body)
    public_send(method, "/api/v1/#{path}", params: body.to_json,
                                           headers: { 'Authorization' => "Bearer #{token}", 'Content-Type' => 'application/json' })
    response.parsed_body
  end

  def create_story(**fields)
    send_json(:post, 'tickets', { project: 'API', title: 'Sign in', **fields })
  end

  def number(story)
    "API-#{story.ticket_number}"
  end

  it 'creates a story with its tasks' do
    body = create_story(sprint: 'Sprint 1', assignee: 'me', points: 3, tags: ['auth'], tasks: [{ title: 'Form' }, { title: 'Test' }])

    expect(response).to have_http_status(:created)
    expect(body).to include('title' => 'Sign in', 'points' => 3.0, 'done' => false, 'tags' => ['auth'])
    expect(body['status']['name']).to eq('Todo')
    expect(body['sprint']['id']).to eq(sprint.id)
    expect(body['assignee']['name']).to eq(user.username)
    expect(body['tasks'].pluck('title')).to contain_exactly('Form', 'Test')
    expect(body['created_by']).to eq(user.username)
  end

  it 'creates nothing when one of the tasks is wrong' do
    create_story(tasks: [{ title: 'Form' }, { title: 'Test', status: 'Nope' }])

    expect(response).to have_http_status(:unprocessable_content)
    expect(Ticket.count).to eq(0)
  end

  it 'adds a task to a story' do
    story = create(:story, project: project, project_ticket_status: todo)

    body = send_json(:post, 'tickets', { project: 'API', type: 'task', story: number(story), title: 'Form' })

    expect(body['story']['number']).to eq(number(story))
  end

  it 'refuses what it does not understand, with the choices' do
    expect(create_story(assigne: 'me')['error']).to eq('unknown_field')
    expect(create_story(status: 'Doing')['choices']).to eq(%w[Todo Done])
    expect(create_story(assignee: create(:user).username)['choices']).to eq([user.username])
    expect(create_story(points: -1)['field']).to eq('points')
    expect(send_json(:post, 'tickets', { project: 'API' })['field']).to eq('title')
    expect(Ticket.count).to eq(0)
  end

  describe 'changing a ticket' do
    let!(:story) { create(:story, project: project, project_ticket_status: todo, title: 'Old', assignee: user) }

    it 'changes only what is sent, and records who did it' do
      body = send_json(:patch, "tickets/#{number(story)}", { status: 'Done', sprint: 'Sprint 1', assignee: nil })

      expect(body).to include('title' => 'Old', 'done' => true, 'assignee' => nil)
      expect(body['sprint']['name']).to eq('Sprint 1')
      expect(story.versions.last.whodunnit).to eq(user.id.to_s)
    end

    it 'does not overwrite a change made after the version that was read' do
      seen = story.generation_number
      story.update!(title: 'Changed by someone')

      body = send_json(:patch, "tickets/#{number(story)}", { title: 'Mine', generation_number: seen })

      expect(response).to have_http_status(:conflict)
      expect(body['changes']).to include('field' => 'title', 'before' => 'Old', 'after' => 'Changed by someone')
      expect(story.reload.title).to eq('Changed by someone')

      send_json(:patch, "tickets/#{number(story)}", { title: 'Mine', generation_number: body['generation_number'] })
      expect(story.reload.title).to eq('Mine')
    end

    it 'moves within the list' do
      second = create(:story, project: project, project_ticket_status: todo)
      story.update!(row_order_position: :first)

      send_json(:patch, "tickets/#{number(second)}", { position: 'top' })

      expect(Story.order(:sort_order).first).to eq(second)
    end

    it 'adds and removes tags one at a time' do
      send_json(:patch, "tickets/#{number(story)}", { add_tags: %w[a b] })
      body = send_json(:patch, "tickets/#{number(story)}", { remove_tags: ['a'] })

      expect(body['tags']).to eq(['b'])
    end

    it 'keeps a task in the sprint of its story' do
      task = create(:task, project: project, story: story, project_ticket_status: todo)

      send_json(:patch, "tickets/API-#{task.ticket_number}", { sprint: 'Sprint 1' })

      expect(response).to have_http_status(:unprocessable_content)
    end
  end

  it 'writes a comment' do
    story = create(:story, project: project, project_ticket_status: todo)

    body = send_json(:post, "tickets/#{number(story)}/comments", { body: 'Done on my side' })

    expect(response).to have_http_status(:created)
    expect(body['author']).to eq(user.username)
  end

  context 'as a viewer' do
    let(:role) { :project_viewer }
    let!(:story) { create(:story, project: project, project_ticket_status: todo) }

    it 'cannot write, whatever the token says' do
      expect(create_story['error']).to eq('forbidden_by_role')
      expect(send_json(:patch, "tickets/#{number(story)}", { title: 'x' })['error']).to eq('forbidden_by_role')
      expect(send_json(:post, "tickets/#{number(story)}/comments", { body: 'x' })['error']).to eq('forbidden_by_role')
      expect(Comment.count).to eq(0)
    end
  end

  context 'with a reading token' do
    let(:abilities) { %w[tickets:read] }

    it 'cannot write' do
      expect(create_story['error']).to eq('missing_ability')
    end
  end
end
