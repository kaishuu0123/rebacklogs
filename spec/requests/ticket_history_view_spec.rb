require 'rails_helper'

RSpec.describe 'チケットの取得結果の履歴とタスク', type: :request do
  let(:user)    { create(:user) }
  let(:group)   { create(:group).tap { |g| g.users << user } }
  let(:project) { create(:project).tap { |p| p.groups << group } }
  let(:status)  { create(:project_ticket_status, project: project) }
  let(:story)   { create(:story, project: project, project_ticket_status: status) }

  before { sign_in user }

  def show
    get "/projects/#{project.id}/stories/#{story.id}", as: :json
    response.parsed_body
  end

  it '並び順だけの変更は、履歴に出さない' do
    PaperTrail.request(enabled: true) { story.update!(sort_order: 123) }

    expect(show['histories']).to eq([])
  end

  it '完了の変化は、空欄ではなく真偽で返す' do
    done = create(:project_ticket_status, :done, project: project)
    story
    PaperTrail.request(enabled: true) { story.update!(project_ticket_status: done) }

    change = show['histories'].last['changes'].find { |c| c['attribute'] == 'is_done' }
    expect(change).to include('before' => false, 'after' => true)
  end

  it 'タスクは番号順に並ぶ' do
    tasks = Array.new(3) { create(:task, project: project, story: story, project_ticket_status: status) }
    tasks.zip([3, 2, 1]).each { |task, order| task.update_columns(sort_order: order) }

    expect(show['tasks'].pluck('id')).to eq(tasks.map(&:id))
  end
end
