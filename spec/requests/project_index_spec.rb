require 'rails_helper'

RSpec.describe 'プロジェクト一覧', type: :request do
  let(:user) { create(:user) }
  let!(:older) { mine(title: 'Alpha', ticket_prefix: 'AL', updated_at: 2.days.ago) }
  let!(:newer) { mine(title: 'Beta', ticket_prefix: 'BE') }

  before { sign_in user }

  def mine(**attributes)
    create(:project, **attributes).tap { |project| project.group_projects.create!(group: user.personal_group, role: :project_admin) }
  end

  def titles(**query)
    get projects_path, params: query
    Nokogiri::HTML(response.body).css('#project-list li a').map(&:text)
  end

  it '並び順を切り替える' do
    expect(titles).to eq(%w[Beta Alpha])
    expect(titles(sort: 'title')).to eq(%w[Alpha Beta])
    expect(titles(sort: 'nope')).to eq(%w[Beta Alpha])
  end

  it '名前で絞り込み、進行中の Sprint の数を出す' do
    create(:sprint, project: newer)
    create(:sprint, project: newer, closed: true)

    expect(titles(keywords: 'bet')).to eq(['Beta'])
    expect(response.body).to include('BE', I18n.t('projects.index.opening_sprints', count: 1))
  end

  it '所属するプロジェクトがあれば、表示中の一覧になくても作成を促さない' do
    create(:project, title: 'Gamma', ticket_prefix: 'GA', is_public: true)

    expect(titles(keywords: 'gam')).to eq(['Gamma'])
    expect(response.body).not_to include(ERB::Util.html_escape(I18n.t('projects.index.is_not_exists_own_project')))
  end

  it '所属するプロジェクトがなければ作成を促す' do
    create(:project, title: 'Gamma', ticket_prefix: 'GA', is_public: true)
    GroupProject.where(group_id: user.group_ids).delete_all

    get projects_path

    expect(response.body).to include(ERB::Util.html_escape(I18n.t('projects.index.is_not_exists_own_project')))
  end

  it '作成の画面を出す' do
    get new_project_path

    expect(response).to have_http_status(:ok)
    expect(response.body).to include(I18n.t('projects.form.public'))
  end
end
