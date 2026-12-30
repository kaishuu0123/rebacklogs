require 'rails_helper'

RSpec.describe 'Archiving a project', type: :request do
  let(:user) { create(:user) }
  let!(:project) { create(:project, title: 'Old site', ticket_prefix: 'OLD') }
  let!(:status) { create(:project_ticket_status, project: project) }
  let!(:sprint) { create(:sprint, project: project) }
  let!(:story) { create(:story, project: project, project_ticket_status: status, title: 'Before') }
  let(:role) { :project_admin }

  before do
    Setting.installed = true
    group = create(:group)
    group.group_users.create!(user: user)
    project.group_projects.create!(group: group, role: role)
    sign_in user
  end

  def archive!
    project.update!(archived_at: Time.current)
  end

  describe 'who can archive and restore' do
    it 'lets a project admin do both' do
      patch archive_project_path(project)
      expect(project.reload).to be_archived

      patch unarchive_project_path(project)
      expect(project.reload).not_to be_archived
    end

    context 'as a member' do
      let(:role) { :project_member }

      it 'refuses' do
        patch archive_project_path(project)
        expect(project.reload).not_to be_archived

        archive!
        patch unarchive_project_path(project)
        expect(project.reload).to be_archived
      end
    end
  end

  # 画面の操作だけでなく、システム管理者にも効く
  describe 'an archived project' do
    before { archive! }

    shared_examples 'read only' do
      it 'can be read' do
        get project_sprints_path(project, format: :json)
        expect(response).to have_http_status(:ok)
        get project_story_path(project, story, format: :json)
        expect(response).to have_http_status(:ok)
      end

      it 'refuses every change to tickets, sprints and comments' do
        expect do
          post project_stories_path(project, format: :json), params: { project_id: project.id, title: 'New' }
          post project_sprints_path(project, format: :json), params: { project_id: project.id, title: 'New sprint' }
          post project_story_comments_path(project, story), params: { ticket_id: story.id, body: 'hi' }, as: :json
          post tags_project_story_path(project, story), params: { name: 'x' }, as: :json
        end.to(not_change { [Ticket.count, Sprint.count, Comment.count, Tag.count] })

        patch project_story_path(project, story, format: :json), params: { title: 'After' }, as: :json
        patch project_sprint_path(project, sprint, format: :json), params: { closed: true }, as: :json
        expect(story.reload.title).to eq('Before')
        expect(sprint.reload).not_to be_closed
      end

      it 'refuses changes to its settings' do
        patch project_path(project), params: { project: { title: 'Renamed' } }
        patch reorder_project_project_ticket_statuses_path(project), params: { ids: [status.id] }, as: :json
        expect(response).to have_http_status(:forbidden)
        expect(project.reload.title).to eq('Old site')
      end
    end

    context 'as its admin' do
      it_behaves_like 'read only'
    end

    context 'as a system admin' do
      before { user.add_role(:system_admin) }

      it_behaves_like 'read only'
    end

    it 'is left out of the project list unless asked for' do
      get projects_path
      expect(response.body).not_to include('Old site')

      get projects_path(archived: '1')
      expect(response.body).to include('Old site')
    end

    it 'says why over the API' do
      token = AccessToken.issue(user: user, name: 'spec', expiry: '30', abilities: %w[tickets:write comments:write], all_projects: true).token
      headers = { 'Authorization' => "Bearer #{token}" }

      post "/api/v1/tickets/#{story.ticket_number_with_ticket_prefix}/comments", params: { body: 'hi' }, headers: headers, as: :json
      expect(response.parsed_body['error']).to eq('project_archived')

      post '/api/v1/tickets', params: { project: 'OLD', title: 'New' }, headers: headers, as: :json
      expect(response).to have_http_status(:forbidden)
      expect(response.parsed_body['error']).to eq('project_archived')
    end
  end
end

RSpec::Matchers.define_negated_matcher :not_change, :change unless RSpec::Matchers.method_defined?(:not_change)
