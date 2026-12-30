require 'rails_helper'

RSpec.describe '完了した Sprint の一覧', type: :request do
  let(:user)    { create(:user) }
  let(:group)   { create(:group).tap { |g| g.users << user } }
  let(:project) { create(:project).tap { |p| p.group_projects.create!(group: group, role: :project_viewer) } }

  before do
    sign_in user
    12.times do |i|
      create(:sprint, project: project, title: "S#{i + 1}", closed: true, created_at: (20 - i).days.ago)
    end
    create(:sprint, project: project, title: '進行中', closed: false)
  end

  def fetch(page = nil)
    get "/projects/#{project.id}/api/closed_sprints.json", params: { page: page }.compact
    response.parsed_body
  end

  def titles(body) = body['sprints'].map { |s| s['title'] }

  it '新しい順に 10 本ずつ返す' do
    body = fetch
    expect(body.values_at('total', 'page', 'per_page')).to eq([12, 1, 10])
    expect(titles(body)).to eq((3..12).to_a.reverse.map { |n| "S#{n}" })
    expect(titles(fetch(2))).to eq(%w[S2 S1])
  end

  it '範囲の外のページは、ある分の端を返す' do
    expect(fetch(99)['page']).to eq(2)
    expect(fetch('abc')['page']).to eq(1)
  end
end
