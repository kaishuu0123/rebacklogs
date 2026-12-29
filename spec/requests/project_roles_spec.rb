require 'rails_helper'

RSpec.describe 'プロジェクトの役割', type: :request do
  let(:owner) { create(:user) }
  let(:project) { create(:project) }
  let!(:owner_link) { project.group_projects.create!(group: owner.personal_group, role: :project_admin) }
  let(:status) { create(:project_ticket_status, project: project) }
  let(:category) { create(:project_ticket_category, project: project) }
  let(:sprint) { create(:sprint, project: project) }
  let(:story) { create(:story, project: project, sprint: sprint, project_ticket_status: status) }
  let(:task) { create(:task, project: project, story: story, project_ticket_status: status) }
  let(:user) { create(:user) }
  let!(:others_comment) { Comment.create!(ticket: story, user: owner, body: 'others') }
  let(:own_comment) { Comment.create!(ticket: story, user: user, body: 'own') }
  let(:invited) { create(:user).personal_group }

  def join_as(role)
    project.group_projects.create!(group: user.personal_group, role: role)
  end

  def base
    "/projects/#{project.id}"
  end

  # [説明, メソッド, パス, パラメータ]
  def reads
    [['プロジェクト', :get, base],
     ['Sprint の一覧', :get, "#{base}/sprints.json"],
     ['完了した Sprint', :get, "#{base}/api/closed_sprints.json"],
     ['カンバン', :get, "#{base}/sprints/#{sprint.id}/kanban/api.json"],
     ['ストーリー', :get, "#{base}/stories/#{story.id}.json"],
     ['タスク', :get, "#{base}/tasks/#{task.id}.json"],
     ['ステータス', :get, "#{base}/project_ticket_statuses.json"],
     ['カテゴリ', :get, "#{base}/project_ticket_categories.json"]]
  end

  def writes
    [['ストーリーを作る', :post, "#{base}/stories.json", { title: 'new', project_id: project.id, project_ticket_status_id: status.id }],
     ['ストーリーを変える', :patch, "#{base}/stories/#{story.id}.json", { title: 'changed' }],
     ['タスクを作る', :post, "#{base}/tasks.json", { title: 'new', project_id: project.id, story_id: story.id, project_ticket_status_id: status.id }],
     ['タスクを変える', :patch, "#{base}/tasks/#{task.id}.json", { title: 'changed' }],
     ['タグを足す', :post, "#{base}/stories/#{story.id}/tags.json", { name: 'tag' }],
     ['タグを外す', :delete, "#{base}/stories/#{story.id}/tags.json", { name: 'tag' }],
     ['Sprint を作る', :post, "#{base}/sprints.json", { project_id: project.id, title: 'new' }],
     ['Sprint を閉じる', :patch, "#{base}/sprints/#{sprint.id}.json", { closed: true }],
     ['コメントを書く', :post, "#{base}/stories/#{story.id}/comments.json", { ticket_id: story.id, body: 'hi' }],
     ['自分のコメントを直す', :patch, "#{base}/stories/#{story.id}/comments/#{own_comment.id}.json", { body: 'edited' }],
     ['自分のコメントを消す', :delete, "#{base}/stories/#{story.id}/comments/#{own_comment.id}.json"],
     ['タスクを消す', :delete, "#{base}/tasks/#{task.id}.json"]]
  end

  def administrations
    [['設定の画面', :get, "#{base}/settings"],
     ['編集の画面', :get, "#{base}/edit"],
     ['メンバーの一覧', :get, "#{base}/groups.json"],
     ['名前を変える', :patch, "#{base}.json", { project: { title: 'renamed' } }],
     ['画像を外す', :delete, "#{base}/delete_image.json"],
     ['ステータスを作る', :post, "#{base}/project_ticket_statuses.json", { project_id: project.id, title: 'new' }],
     ['ステータスを変える', :patch, "#{base}/project_ticket_statuses/#{status.id}.json", { title: 'changed' }],
     ['カテゴリを作る', :post, "#{base}/project_ticket_categories.json", { project_id: project.id, title: 'new', color: '#000000' }],
     ['カテゴリを変える', :patch, "#{base}/project_ticket_categories/#{category.id}.json", { title: 'changed' }],
     ['カテゴリを消す', :delete, "#{base}/project_ticket_categories/#{category.id}.json"],
     ['グループを足す', :post, "#{base}/add_group.json", { group_id: invited.id }],
     ['他人のコメントを消す', :delete, "#{base}/stories/#{story.id}/comments/#{others_comment.id}.json"]]
  end

  def call(method, path, params = nil)
    send(method, path, params: params, as: (:json if path.end_with?('.json')))
    response.status
  end

  # 画面は root へのリダイレクト、JSON は 403 が「断られた」
  def denied?(status)
    status == 403 || (status == 302 && response.location == root_url)
  end

  def results(requests)
    requests.to_h do |label, method, path, params|
      status = call(method, path, params)
      outcome = if denied?(status) then :denied
                elsif status < 400 then :allowed
                else status
                end
      [label, outcome]
    end
  end

  def all(requests, outcome)
    requests.to_h { |label, *| [label, outcome] }
  end

  # 公開プロジェクトの画面や、ステータス 201 もここでは「できた」に含める
  before { sign_in user }

  it '管理者は全部できる' do
    join_as(:project_admin)
    requests = reads + writes + administrations

    expect(results(requests)).to eq(all(requests, :allowed))
  end

  it 'メンバーは読み書きでき、設定は変えられない' do
    join_as(:project_member)

    expect(results(reads + writes)).to eq(all(reads + writes, :allowed))
    expect(results(administrations)).to eq(all(administrations, :denied))
  end

  it '閲覧者は読むだけ' do
    join_as(:project_viewer)

    expect(results(reads)).to eq(all(reads, :allowed))
    expect(results(writes + administrations)).to eq(all(writes + administrations, :denied))
  end

  it '公開プロジェクトに来ただけの人も読むだけ' do
    project.update!(is_public: true)

    expect(results(reads)).to eq(all(reads, :allowed))
    expect(results(writes + administrations)).to eq(all(writes + administrations, :denied))
  end

  it '非公開プロジェクトは、入っていなければ何もできない' do
    requests = reads + writes + administrations

    expect(results(requests)).to eq(all(requests, :denied))
  end

  it '役割が重なったら、いちばん強いものが効く' do
    join_as(:project_viewer)
    project.group_projects.create!(group: create(:group).tap { |g| g.users << user }, role: :project_admin)

    expect(results(administrations.first(3))).to eq(all(administrations.first(3), :allowed))
  end

  describe '最後の管理者' do
    before { sign_in owner }

    it 'プロジェクトから外せない' do
      delete "#{base}/delete_group/#{owner.personal_group.id}.json"

      expect(response).to have_http_status(:unprocessable_content)
      expect(owner_link.reload).to be_project_admin
    end

    it '役割を下げられない' do
      expect(owner_link.update(role: :project_member)).to be false
    end

    it 'ユーザーを削除できず、理由にプロジェクト名が出る' do
      others_comment.destroy

      expect(owner.destroy).to be false
      expect(owner.errors.full_messages.first).to include(project.title)
      expect(owner.personal_group.reload).to be_present
    end

    it 'ほかに管理者がいれば削除でき、個人グループも消える' do
      others_comment.destroy
      join_as(:project_admin)
      group_id = owner.personal_group.id

      expect(owner.destroy).to be_truthy
      expect(Group.exists?(group_id)).to be false
    end

    it '最後のグループ管理者は抜けられない' do
      team = create(:group).tap { |g| g.users << [owner, user] }

      expect(team.group_users.find_by!(user: owner).destroy).to be false
      expect(team.group_users.find_by!(user: user).destroy).to be_truthy
    end

    it '管理者がいなくなるグループは消せない' do
      team = create(:group).tap { |g| g.users << owner }
      owner_link.update!(group: team)

      expect(team.destroy).to be false
    end
  end

  describe 'プロジェクトに足せるグループ' do
    before { sign_in owner }

    it '入っていないグループは足せない。人(個人グループ)は足せる' do
      team = create(:group).tap { |g| g.users << user }

      post "#{base}/add_group.json", params: { group_id: team.id }, as: :json
      expect(response).to have_http_status(:forbidden)

      post "#{base}/add_group.json", params: { group_id: user.personal_group.id }, as: :json
      expect(project.group_projects.find_by(group: user.personal_group)).to be_project_member
    end

    it '候補に出るのは、入っているグループと、3 文字以上打った人だけ' do
      hidden = create(:group, name: "#{user.username}-team").tap { |g| g.users << user }

      get '/groups_by_name.json', params: { name: user.username[0, 2] }
      expect(response.parsed_body.pluck('id')).not_to include(user.personal_group.id, hidden.id)

      get '/groups_by_name.json', params: { name: user.username }
      expect(response.parsed_body.pluck('id')).to include(user.personal_group.id)
      expect(response.parsed_body.pluck('id')).not_to include(hidden.id)
    end
  end
end
