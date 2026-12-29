require 'rails_helper'

RSpec.describe 'Ticket deletion and authors', type: :request do
  let(:user) { create(:user) }
  let(:group) { create(:group).tap { |g| g.users << user } }
  let(:project) { create(:project).tap { |p| p.groups << group } }
  let(:status) { create(:project_ticket_status, project: project) }
  let(:story) { create(:story, project: project, project_ticket_status: status) }

  before { sign_in user }

  it 'コメントのあるストーリーを削除すると、コメントも消える' do
    Comment.create!(ticket: story, user: user, body: %q(コメント))

    expect do
      delete "/projects/#{project.id}/stories/#{story.id}", as: :json
    end.to change(Comment, :count).by(-1)

    expect(response).to have_http_status(:no_content)
    expect(Ticket.exists?(story.id)).to be false
  end

  it 'タスクのあるストーリーは削除できず、何も消えない' do
    task = create(:task, project: project, project_ticket_status: status, story: story)
    Comment.create!(ticket: story, user: user, body: %q(コメント))

    expect do
      delete "/projects/#{project.id}/stories/#{story.id}", as: :json
    end.not_to change(Comment, :count)

    expect(response).to have_http_status(:unprocessable_content)
    expect(response.parsed_body['error']).to eq('has_tasks')
    expect(Ticket.where(id: [story.id, task.id]).count).to eq(2)
  end

  it 'タスクは削除できる' do
    task = create(:task, project: project, project_ticket_status: status, story: story)

    delete "/projects/#{project.id}/tasks/#{task.id}", as: :json

    expect(response).to have_http_status(:no_content)
    expect(Ticket.exists?(task.id)).to be false
  end

  it '作成者と更新者を返す' do
    post "/projects/#{project.id}/stories",
         params: { title: '新規', project_ticket_status_id: status.id }, as: :json
    created = Story.order(:id).last
    patch "/projects/#{project.id}/stories/#{created.id}", params: { title: '変更' }, as: :json

    get "/projects/#{project.id}/stories/#{created.id}", as: :json

    expect(response.parsed_body['created_user']).to eq('id' => user.id, 'username' => user.username)
    expect(response.parsed_body['last_updated_user']).to eq('id' => user.id, 'username' => user.username)
  end

  it '作成の履歴がないチケットも表示できる' do
    PaperTrail::Version.where(item_id: story.id).delete_all

    get "/projects/#{project.id}/stories/#{story.id}", as: :json

    expect(response).to have_http_status(:ok)
    expect(response.parsed_body).not_to have_key('created_user')
  end
end
