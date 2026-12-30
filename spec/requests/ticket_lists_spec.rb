require 'rails_helper'

RSpec.describe 'Ticket list', type: :request do
  let(:user) { create(:user) }
  let!(:project) { create(:project, ticket_prefix: 'TL') }
  let!(:todo) { create(:project_ticket_status, project: project, title: 'Todo', sort_order: 1) }
  let!(:done) { create(:project_ticket_status, project: project, title: 'Done', is_done: true, sort_order: 2) }
  let!(:sprint) { create(:sprint, project: project, title: 'Sprint 1') }
  let!(:category) { create(:project_ticket_category, project: project) }
  let!(:story) do
    create(:story, project: project, project_ticket_status: todo, sprint: sprint, project_ticket_category: category,
                   title: 'Sign in', assignee: user)
  end
  let!(:task) { create(:task, project: project, story: Story.find(story.id), project_ticket_status: todo, title: 'Write the form') }
  let!(:old) { create(:story, project: project, project_ticket_status: done, title: 'Old work', body: 'the legacy screen') }

  before do
    join(user, :project_member)
    sign_in user
  end

  def join(member, role)
    group = create(:group)
    group.group_users.create!(user: member)
    project.group_projects.create!(group: group, role: role)
  end

  def search(query = {})
    get "/projects/#{project.id}/tickets.json", params: query
    response.parsed_body
  end

  def titles(conditions = {}, **query)
    search({ c: conditions, **query })['tickets'].pluck('title')
  end

  it 'lists everything newest first when there is no condition' do
    expect(titles).to eq(['Old work', 'Write the form', 'Sign in'])
  end

  it 'combines rows with AND' do
    expect(titles({ status: { op: 'not_in', v: [done.id.to_s] }, type: { op: 'in', v: ['task'] } })).to eq(['Write the form'])
  end

  it "filters a task by its story's sprint and category" do
    expect(titles({ sprint: { op: 'in', v: [sprint.id.to_s] } })).to eq(['Write the form', 'Sign in'])
    expect(titles({ category: { op: 'blank' } })).to eq(['Old work'])
    expect(titles({ category: { op: 'not_in', v: [category.id.to_s] } })).to eq(['Old work'])
  end

  it 'includes the unset ones in "none of"' do
    expect(titles({ assignee: { op: 'not_in', v: [user.id.to_s] } })).to eq(['Old work', 'Write the form'])
    expect(titles({ assignee: { op: 'in', v: ['me'] } })).to eq(['Sign in'])
    expect(titles({ assignee: { op: 'blank' } })).to eq(['Old work', 'Write the form'])
  end

  it 'filters by tag' do
    tag = Tag.create!(name: 'ui', project: project)
    story.tag_tickets.create!(tag: tag)

    expect(titles({ tag: { op: 'in', v: [tag.id.to_s] } })).to eq(['Sign in'])
    expect(titles({ tag: { op: 'blank' } })).to eq(['Old work', 'Write the form'])
  end

  it 'searches title and body separately, from two characters' do
    expect(titles({ title: { op: 'contains', v: ['form'] } })).to eq(['Write the form'])
    expect(titles({ body: { op: 'contains', v: ['legacy'] } })).to eq(['Old work'])
    expect(titles({ title: { op: 'contains', v: ['f'] } }).size).to eq(3)
    expect(titles({ title: { op: 'contains', v: ['%%'] } })).to be_empty
  end

  it 'ignores a row without a value and a field it does not know' do
    expect(titles({ status: { op: 'in' }, secret: { op: 'in', v: ['1'] } }).size).to eq(3)
  end

  it 'sorts by a column' do
    expect(titles({}, sort: 'title', dir: 'asc')).to eq(['Old work', 'Sign in', 'Write the form'])
    expect(titles({}, sort: 'sprint', dir: 'asc').last).to eq('Old work')
    expect(titles({}, sort: 'id; drop table tickets', dir: 'asc').first).to eq('Sign in')
  end

  it 'pages without counting' do
    stub_const('TicketFilter::PER_PAGE', 2)

    expect(search).to include('page' => 1, 'more' => true)
    expect(search(page: 2)['tickets'].pluck('title')).to eq(['Sign in'])
    expect(search(page: 2)['more']).to be(false)
  end

  it 'never shows tickets of another project' do
    other = create(:project, ticket_prefix: 'XX')
    create(:story, project: other, project_ticket_status: create(:project_ticket_status, project: other))

    expect(titles.size).to eq(3)
  end

  it 'renders the page' do
    get "/projects/#{project.id}/tickets"

    expect(response).to have_http_status(:ok)
    expect(response.body).to include('TicketList')
  end

  it 'refuses someone outside a private project' do
    sign_in create(:user)
    get "/projects/#{project.id}/tickets.json"

    expect(response).to have_http_status(:forbidden)
  end

  describe 'changing several at once' do
    let(:other_sprint) { create(:sprint, project: project, title: 'Sprint 2') }

    def bulk(tickets, **changes)
      patch "/projects/#{project.id}/tickets/bulk",
            params: { tickets: tickets.map { |t| { id: t.id, generation_number: t.reload.generation_number } }, **changes }, as: :json
      response.parsed_body
    end

    it 'changes status, assignee and sprint, and records who did it' do
      bulk([story, task], project_ticket_status_id: done.id.to_s)
      expect([story.reload.project_ticket_status, task.reload.project_ticket_status]).to eq([done, done])
      expect(task.versions.last.whodunnit).to eq(user.id.to_s)

      bulk([story, old], sprint_id: other_sprint.id.to_s)
      expect([story.reload.sprint, old.reload.sprint]).to eq([other_sprint, other_sprint])

      bulk([story], sprint_id: '', assignee_id: '')
      expect([story.reload.sprint, story.assignee]).to eq([nil, nil])
    end

    it 'changes nothing when one of them was changed first' do
      rows = [story, old].map { |t| { id: t.id, generation_number: t.reload.generation_number } }
      old.update!(title: 'Older work')

      patch "/projects/#{project.id}/tickets/bulk", params: { tickets: rows, assignee_id: '' }, as: :json

      expect(response).to have_http_status(:conflict)
      expect(response.parsed_body['numbers']).to eq(["TL-#{old.ticket_number}"])
      expect(story.reload.assignee).to eq(user)
    end

    it 'does not move a task to a sprint' do
      expect(bulk([story, task], sprint_id: other_sprint.id.to_s)['error']).to eq('tasks_cannot_move')
      expect(story.reload.sprint).to eq(sprint)
    end

    it 'refuses values from elsewhere' do
      other = create(:project, ticket_prefix: 'XX')
      foreign = create(:project_ticket_status, project: other)

      expect(bulk([story], project_ticket_status_id: foreign.id.to_s)['error']).to eq('unknown_status')
      expect(bulk([story], assignee_id: create(:user).id.to_s)['error']).to eq('unknown_assignee')
      expect(bulk([story], sprint_id: create(:sprint, project: project, closed: true).id.to_s)['error']).to eq('unknown_sprint')
    end

    it 'refuses a viewer' do
      viewer = create(:user)
      join(viewer, :project_viewer)
      sign_in viewer

      patch "/projects/#{project.id}/tickets/bulk",
            params: { tickets: [{ id: story.id, generation_number: story.reload.generation_number }], assignee_id: '' }, as: :json

      expect(response).to have_http_status(:forbidden)
      expect(story.reload.assignee).to eq(user)
    end
  end
end
