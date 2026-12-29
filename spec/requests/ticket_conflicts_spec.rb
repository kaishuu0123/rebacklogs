require 'rails_helper'

RSpec.describe 'Ticket conflicts', type: :request do
  let(:user)    { create(:user) }
  let(:group)   { create(:group).tap { |g| g.users << user } }
  let(:project) { create(:project).tap { |p| p.groups << group } }
  let(:status)  { create(:project_ticket_status, project: project, title: 'New') }
  let(:done)    { create(:project_ticket_status, project: project, title: 'Done', is_done: true) }
  let(:story) do
    create(:story, project: project, project_ticket_status: status, title: 'before', body: 'base')
  end

  before { sign_in user }

  def update_story(params)
    patch project_story_path(project, story), params: params, as: :json
  end

  def json = response.parsed_body

  it '同じ版を送ると保存して、版が上がる' do
    update_story(title: 'mine', generation_number: story.generation_number)

    expect(response).to have_http_status(:ok)
    expect(json['generation_number']).to eq(story.generation_number + 1)
  end

  it '版を送らなければ、比べずに保存する' do
    update_story(title: 'mine')

    expect(response).to have_http_status(:ok)
  end

  context 'ほかの保存が先に入ったとき' do
    let!(:opened) { story.generation_number }

    before { update_story(body: 'theirs', project_ticket_status_id: done.id) }

    it '保存せずに 409 を返す' do
      update_story(title: 'mine', generation_number: opened)

      expect(response).to have_http_status(:conflict)
      expect(story.reload.title).to eq('before')
    end

    it '相手が変えた項目と、いまの内容を返す' do
      update_story(title: 'mine', generation_number: opened)

      expect(json['changes']).to include(
        { 'attribute' => 'body', 'before' => 'base', 'after' => 'theirs' },
        { 'attribute' => 'status', 'before' => 'New', 'after' => 'Done' }
      )
      expect(json['current']).to include('body' => 'theirs', 'generation_number' => opened + 1)
      expect(json['changed_by']).to eq(user.username)
    end

    it 'タグも変えない' do
      update_story(tags: [{ name: 'mine' }], generation_number: opened)

      expect(story.reload.tags).to be_empty
    end

    it '履歴から引けない版は、上書きせずに changes を null にする' do
      update_story(title: 'mine', generation_number: 999)

      expect(response).to have_http_status(:conflict)
      expect(json['changes']).to be_nil
    end
  end

  describe '版が上がる条件' do
    it '同じ値の保存と touch では上がらない' do
      story
      expect { story.update!(title: story.title) }.not_to(change { story.reload.generation_number })
      expect { story.touch }.not_to(change { story.reload.generation_number })
    end

    it 'touch では履歴を作らない' do
      story
      expect { story.touch }.not_to(change { story.versions.count })
    end

    it 'タスクが全部終わってストーリーが完了になると、上がる' do
      # 実際のリクエストと同じように、読み直した記録を使う
      id = create(:task, project: project, story: Story.find(story.id), project_ticket_status: status).id

      expect { Task.find(id).update!(project_ticket_status: done) }
        .to change { story.reload.generation_number }.by(1)
    end
  end

  it '版の番号は、更新履歴に出さない' do
    update_story(title: 'mine')
    get project_story_path(project, story), as: :json

    attributes = json['histories'].flat_map { |h| h['changes'] }.pluck('attribute')
    expect(attributes).to eq(['title'])
  end
end
