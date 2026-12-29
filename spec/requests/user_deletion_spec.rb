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

    it 'コメントのあるユーザーは削除できず、所属も残る' do
      comment_by(user)
      groups = user.groups.to_a

      delete application_settings_user_management_path(user)

      expect(response).to redirect_to(application_settings_user_managements_path)
      expect(flash[:alert]).to be_present
      expect(User.exists?(user.id)).to be true
      expect(user.reload.groups.to_a).to eq(groups)
    end

    it 'コメントのないユーザーは削除できる' do
      target = create(:user)

      delete application_settings_user_management_path(target)

      expect(User.exists?(target.id)).to be false
    end
  end

  describe '本人によるアカウント削除' do
    before { sign_in user }

    it 'コメントがあると断り、ログインしたままにする' do
      comment_by(user)

      delete user_registration_path

      expect(response).to redirect_to(edit_user_registration_path)
      expect(flash[:alert]).to be_present
      expect(User.exists?(user.id)).to be true
      get edit_user_registration_path
      expect(response).to have_http_status(:ok)
    end

    it 'コメントがなければ削除できる' do
      delete user_registration_path

      expect(User.exists?(user.id)).to be false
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
