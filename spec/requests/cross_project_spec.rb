require 'rails_helper'

# 別のプロジェクトのものを指定できないことと、CSRF の確認
RSpec.describe 'Cross-project references and CSRF', type: :request do
  let(:user) { create(:user) }

  def project_for(owner)
    create(:project).tap do |project|
      project.group_projects.create!(group: owner.personal_group!, role: :project_admin)
    end
  end

  let(:mine) { project_for(user) }
  let(:theirs) { project_for(create(:user)) }
  let(:status) { create(:project_ticket_status, project: mine) }
  let(:story) { create(:story, project: mine, project_ticket_status: status) }
  let(:task) { create(:task, project: mine, story: story, project_ticket_status: status) }
  let(:their_sprint) { create(:sprint, project: theirs) }
  let(:their_category) { create(:project_ticket_category, project: theirs) }

  before do
    Setting.installed = true
    sign_in user
  end

  it 'refuses a sprint or category of another project on a task' do
    { sprint_id: their_sprint.id, project_ticket_category_id: their_category.id }.each do |key, value|
      patch "/projects/#{mine.id}/tasks/#{task.id}.json", params: { key => value }, as: :json

      expect(response).to have_http_status(:unprocessable_content)
      expect(task.reload[key]).to be_nil
    end
  end

  it 'does not name records of another project left in the history' do
    task.update_column(:sprint_id, their_sprint.id)
    task.update!(sprint_id: nil)
    expect(task.versions.last.object_changes).to include('sprint_id') # 履歴に残ったことを先に確かめる

    get "/projects/#{mine.id}/tasks/#{task.id}.json"

    expect(response).to have_http_status(:ok)
    expect(response.body).not_to include(their_sprint.title)
  end

  it 'does not delete the account without the CSRF token' do
    ActionController::Base.allow_forgery_protection = true
    delete '/users'

    expect(response).to have_http_status(:unprocessable_content)
    expect(user.reload).not_to be_deleted
  ensure
    ActionController::Base.allow_forgery_protection = false
  end
end
