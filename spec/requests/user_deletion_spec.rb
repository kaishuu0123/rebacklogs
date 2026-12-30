require 'rails_helper'

RSpec.describe 'ユーザーの削除と役割の変更', type: :request do
  let(:user) { create(:user) }
  let(:admin) { create(:admin_user) }
  let(:project) { create(:project) }
  let(:status) { create(:project_ticket_status, project: project) }
  let(:story) { create(:story, project: project, project_ticket_status: status) }

  def comment_by(author)
    Comment.create!(ticket: story, user: author, body: 'コメント')
  end

  describe '管理画面からの削除' do
    before { sign_in admin }

    it '行は残して中身を消し、コメントと担当は残る' do
      comment = comment_by(user)
      story.update!(assignee: user)
      name = user.username
      email = user.email

      delete application_settings_user_management_path(user)

      user.reload
      expect(user).to be_deleted
      expect(user.deleted_username).to eq(name)
      expect(user.email).not_to eq(email)
      expect(user.encrypted_password).to eq('')
      expect(user.groups).to be_empty
      expect(user.roles).to be_empty
      expect(comment.reload.user.username).to eq(I18n.t('user.deleted_name', locale: :en))
      expect(story.reload.assignee).to eq(user)
    end

    it '空いた名前とメールで、もう一度登録できる' do
      target = create(:user)
      name = target.username
      email = target.email

      delete application_settings_user_management_path(target)

      expect(create(:user, username: name, email: email)).to be_persisted
    end

    it '承認を待っている人を断るときは、行ごと消す' do
      target = create(:user, pending_approval: true)

      delete application_settings_user_management_path(target)

      expect(User.exists?(target.id)).to be false
    end

    it '一覧では隠し、頼まれたら元の名前と一緒に出す' do
      target = create(:user, username: 'gone-person')
      delete application_settings_user_management_path(target)

      get application_settings_user_managements_path
      expect(response.body).not_to include('gone-person ')
      expect(response.body).not_to include('Was: gone-person')

      get application_settings_user_managements_path(deleted: '1')
      expect(response.body).to include('Was: gone-person')
    end

    it '最後のプロジェクト管理者は消せない' do
      target = create(:user)
      project.group_projects.create!(group: target.personal_group, role: :project_admin)

      delete application_settings_user_management_path(target)

      expect(flash[:alert]).to be_present
      expect(target.reload).not_to be_deleted
    end
  end

  describe '停止と再開' do
    before { sign_in admin }

    let!(:target) { create(:user, password: 'password123') }

    it '停止した人は、ログインもトークンも使えない。再開すると戻る' do
      token = AccessToken.issue(user: target, name: 'spec', expiry: '30', abilities: %w[projects:read], all_projects: true).token

      patch application_settings_user_managements_suspend_path(target)

      expect(target.reload).to be_suspended
      expect(target).not_to be_active_for_authentication
      expect(AccessToken.authenticate(token)).to be_nil

      patch application_settings_user_managements_resume_path(target)

      expect(target.reload).to be_active_for_authentication
      expect(AccessToken.authenticate(token)).to be_present
    end

    it 'ログイン中の人は、次の要求で追い出される' do
      sign_in target
      target.suspend!

      get projects_path

      expect(response).to redirect_to(new_user_session_path)
    end

    it '自分は停止できない' do
      patch application_settings_user_managements_suspend_path(admin)

      expect(admin.reload).not_to be_suspended
    end

    it '停止した管理者は、残りの管理者に数えない' do
      other = create(:admin_user)
      other.suspend!

      expect(admin.last_system_admin?).to be true
    end
  end

  describe '本人によるアカウント削除' do
    before { sign_in user }

    it 'コメントがあっても消せて、ログアウトする' do
      comment_by(user)

      delete user_registration_path

      expect(user.reload).to be_deleted
      get projects_path
      expect(response).to redirect_to(new_user_session_path)
    end
  end

  it '個人設定の見出しに、置き換え前の文字が残らない' do
    sign_in user

    get edit_user_registration_path(locale: 'ja'), headers: { 'Accept-Language' => 'ja' }

    expect(response.body).to include('アカウント設定')
    expect(response.body).not_to include('%{')
  end

  describe '役割の変更' do
    before { sign_in admin }

    def update_role(role)
      patch application_settings_user_management_path(user), params: { user: { role: role } }
    end

    it '成功の通知を出す' do
      update_role('system_admin')

      expect(user.reload.has_role?(:system_admin)).to be true
      expect(flash[:notice]).to be_present
      expect(flash[:alert]).to be_nil
    end

    it '知らない役割は断り、役割を変えない' do
      before = user.roles.map(&:name)

      update_role('owner')

      expect(flash[:alert]).to eq(I18n.t('message.unknown_role', locale: :en))
      expect(flash[:notice]).to be_nil
      expect(user.reload.roles.map(&:name)).to eq(before)
    end
  end
end
