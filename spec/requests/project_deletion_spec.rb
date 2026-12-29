require 'rails_helper'

RSpec.describe 'Project deletion', type: :request do
  let(:user) { create(:user) }
  let(:group) { create(:group).tap { |g| g.group_users.create!(user: user) } }
  let!(:project) { create(:project, title: 'Doomed') }
  let!(:link) { project.group_projects.create!(group: group, role: :project_admin) }
  let(:status) { ProjectTicketStatus.create!(project: project, title: 'Todo', sort_order: 1) }
  let(:sprint) { Sprint.create!(project: project, title: 'S1') }
  let(:story) do
    Story.create!(project: project, sprint: sprint, project_ticket_status: status, title: 'story')
  end

  before do
    ProjectTicketCategory.create!(project: project, title: 'c', color: '#fff')
    task = Task.create!(project: project, story: story, project_ticket_status: status, title: 'task')
    task.comments.create!(user: user, body: 'hi')
    task.tags << Tag.create!(project: project, name: 'tag')
    sign_in user
  end

  def destroy_project(title: 'Doomed')
    delete project_path(project), params: { confirm_title: title }, as: :json
  end

  it 'deletes the project with everything in it' do
    destroy_project

    expect(response).to have_http_status(:no_content)
    expect(Project.exists?(project.id)).to be(false)
    [Ticket, Sprint, Tag, ProjectTicketStatus, ProjectTicketCategory, GroupProject].each do |model|
      expect(model.where(project_id: project.id)).to be_empty
    end
    expect(Comment.count).to eq(0)
    expect(TagTicket.count).to eq(0)
    expect(PaperTrail::Version.where(item_type: 'Ticket')).to be_empty
    expect(Group.exists?(group.id)).to be(true)
  end

  it 'refuses when the typed name differs' do
    destroy_project(title: 'doomed')

    expect(response).to have_http_status(:unprocessable_content)
    expect(Project.exists?(project.id)).to be(true)
  end

  it 'is not allowed to a project member' do
    link.update_columns(role: GroupProject.roles[:project_member])

    destroy_project

    expect(Project.exists?(project.id)).to be(true)
  end

  it 'leaves other projects alone' do
    other = create(:project)
    other_status = ProjectTicketStatus.create!(project: other, title: 'Todo', sort_order: 1)
    kept = Story.create!(project: other, project_ticket_status: other_status, title: 'kept')

    destroy_project

    expect(Ticket.exists?(kept.id)).to be(true)
  end
end
