require 'rails_helper'

RSpec.describe '画面に渡す、自分にできること', type: :request do
  let(:user) { create(:user) }
  let(:project) { create(:project) }

  before { sign_in user }

  def props(name)
    node = Nokogiri::HTML(response.body).at("[data-controller=\"turbo-mount-#{name}\"]")
    JSON.parse(node["data-turbo-mount-#{name}-props-value"])
  end

  { project_admin: [true, true], project_member: [true, false], project_viewer: [false, false] }.each do |role, (write, admin)|
    it "#{role} の出し分け" do
      project.group_projects.create!(group: user.personal_group, role: role)

      get project_path(project)

      expect(props('backlogs')['access']).to eq('canWrite' => write, 'canAdmin' => admin, 'archived' => false, 'userId' => user.id)
      expect(props('project-sidebar')['project']['settingsPath'].present?).to eq(admin)

      # 古い編集の URL は、管理できる人だけ設定へ移る
      get edit_project_path(project)
      expect(response.location.to_s.end_with?(settings_project_path(project))).to eq(admin)
    end
  end
end
