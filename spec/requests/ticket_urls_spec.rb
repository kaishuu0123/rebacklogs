require 'rails_helper'

RSpec.describe 'チケットの URL', type: :request do
  let(:user)    { create(:user) }
  let(:group)   { create(:group).tap { |g| g.users << user } }
  let(:project) { create(:project, ticket_prefix: 'URL').tap { |p| p.groups << group } }
  let(:sprint)  { create(:sprint, project: project) }
  let(:status)  { create(:project_ticket_status, project: project) }
  let(:story)   { create(:story, project: project, sprint: sprint, project_ticket_status: status) }
  let(:task)    { create(:task, project: project, story: story, project_ticket_status: status) }

  def number(ticket)
    ticket.ticket_number_with_ticket_prefix
  end

  # turbo_mount に渡した initialTicket を取り出す
  def initial_ticket_prop(name)
    node = Nokogiri::HTML(response.body).at("[data-controller=\"turbo-mount-#{name}\"]")
    JSON.parse(node["data-turbo-mount-#{name}-props-value"])['initialTicket']
  end

  before { sign_in user }

  describe 'GET /tickets/:ticket_number' do
    def props(name)
      node = Nokogiri::HTML(response.body).at("[data-controller=\"turbo-mount-#{name}\"]")
      JSON.parse(node["data-turbo-mount-#{name}-props-value"])
    end

    it 'ストーリーはバックログの上に全画面で開く' do
      get "/tickets/#{number(story)}"

      expect(props('backlogs')).to include(
        'initialFull' => true,
        'listPath' => project_path(project),
        'initialTicket' => { 'type' => 'stories', 'id' => story.id, 'number' => number(story) }
      )
    end

    it 'タスクは Sprint のカンバンの上に全画面で開く' do
      get "/tickets/#{number(task)}"

      expect(props('kanban')).to include(
        'initialFull' => true,
        'listPath' => project_sprint_kanban_path(project, sprint),
        'initialTicket' => include('type' => 'tasks', 'id' => task.id)
      )
    end

    it 'Sprint にないタスクも、タスクそのものを開く' do
      story.update!(sprint: nil)

      get "/tickets/#{number(task)}"

      expect(props('backlogs')['initialTicket']).to include('type' => 'tasks', 'id' => task.id)
    end

    it '権限がないと、存在しないチケットと同じ応答になる' do
      url = "/tickets/#{number(story)}"
      sign_in create(:user)

      get url

      expect(response).to redirect_to(root_path)
    end
  end

  describe 'GET /:ticket_number（以前の URL）' do
    it 'チケットの URL へ転送する' do
      get "/#{number(story)}"

      expect(response).to redirect_to("/tickets/#{number(story)}")
      expect(response).to have_http_status(:moved_permanently)
    end
  end

  describe '?ticket= を付けて画面を開く' do
    it 'バックログに開くチケットを渡す' do
      get project_path(project, ticket: number(story))

      expect(initial_ticket_prop('backlogs')).to eq('type' => 'stories', 'id' => story.id, 'number' => number(story))
    end

    it 'カンバンに開くチケットを渡す' do
      get project_sprint_kanban_path(project, sprint, ticket: number(task))

      expect(initial_ticket_prop('kanban')).to include('type' => 'tasks', 'id' => task.id)
    end

    it 'ほかのプロジェクトのチケットは渡さない' do
      other_project = create(:project)
      other = create(:story, project: other_project, project_ticket_status: create(:project_ticket_status, project: other_project))

      get project_path(project, ticket: number(other))

      expect(initial_ticket_prop('backlogs')).to be_nil
    end

    it '形の違う値は無視する' do
      get project_path(project, ticket: 'URL-abc')

      expect(initial_ticket_prop('backlogs')).to be_nil
    end
  end
end
