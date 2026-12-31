require 'rails_helper'

RSpec.describe 'Ticket tags', type: :request do
  let(:user)    { create(:user) }
  let(:group)   { create(:group).tap { |g| g.users << user } }
  let(:project) { create(:project).tap { |p| p.groups << group } }
  let(:status)  { create(:project_ticket_status, project: project) }
  let(:story)   { create(:story, project: project, project_ticket_status: status) }
  let(:path)    { "/projects/#{project.id}/stories/#{story.id}/tags" }

  def names = story.reload.tags.map(&:name).sort

  context 'ログイン済み・自身のプロジェクト' do
    before { sign_in user }

    it '1 件ずつ足しても、ほかのタグは残る' do
      post path, params: { name: 'a' }, as: :json
      post path, params: { name: 'b.c/d' }, as: :json

      expect(response).to have_http_status(:no_content)
      expect(names).to eq(['a', 'b.c/d'])
    end

    it '同じタグを 2 回足しても 1 つ' do
      2.times { post path, params: { name: 'a' }, as: :json }

      expect(names).to eq(['a'])
    end

    it '指定したタグだけを外す' do
      post path, params: { name: 'a' }, as: :json
      post path, params: { name: 'b' }, as: :json
      delete path, params: { name: 'a' }, as: :json

      expect(names).to eq(['b'])
    end

    it 'バージョンは上がらない' do
      story
      expect { post path, params: { name: 'a' }, as: :json }
        .not_to(change { story.reload.generation_number })
    end

    it 'タスクにも足せる' do
      task = create(:task, project: project, story: story, project_ticket_status: status)
      post "/projects/#{project.id}/tasks/#{task.id}/tags", params: { name: 'a' }, as: :json

      expect(task.reload.tags.map(&:name)).to eq(['a'])
    end

    it 'タスクの取得結果にも、カンバンにも、タグが入る' do
      sprint = create(:sprint, project: project)
      story.update!(sprint: sprint, project_ticket_category: nil)
      story.tags << create(:tag, project: project, name: 's')
      task = create(:task, project: project, story: story, project_ticket_status: status)
      task.tags << create(:tag, project: project, name: 't')

      get "/projects/#{project.id}/tasks/#{task.id}", as: :json
      expect(response.parsed_body['tags'].map { _1['name'] }).to eq(['t'])

      get "/projects/#{project.id}/sprints/#{sprint.id}/kanban/api", as: :json
      card = response.parsed_body.first
      expect(card['tags'].map { _1['name'] }).to eq(['s'])
      expect(card['tasks'].first['tags'].map { _1['name'] }).to eq(['t'])
    end

    it '名前がなければ 400' do
      post path, params: { name: '' }, as: :json

      expect(response).to have_http_status(:bad_request)
    end
  end

  it '他人のプロジェクトは 403' do
    sign_in create(:user)
    post path, params: { name: 'a' }, as: :json

    expect(response).to have_http_status(:forbidden)
    expect(names).to be_empty
  end
end
