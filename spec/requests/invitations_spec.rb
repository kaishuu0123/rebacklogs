require 'rails_helper'

RSpec.describe 'Invitations', type: :request do
  include ActiveSupport::Testing::TimeHelpers

  let!(:admin) { create(:admin_user) }

  after { Setting.local_new_user_policy = '' }

  def issue(days: 7)
    Invitation.issue!(days: days, created_by: admin)
  end

  def sign_up(invite, username: 'newcomer')
    post user_registration_path, params: {
      invite: invite,
      user: { username: username, email: "#{username}@example.com", password: 'password123', password_confirmation: 'password123' }
    }.compact
    User.find_by(username: username)
  end

  context 'when only invited people can sign up' do
    before { Setting.local_new_user_policy = 'none' }

    it 'is closed without a link' do
      get new_user_registration_path
      expect(response).to redirect_to(new_user_session_path)
      expect(sign_up(nil)).to be_nil
    end

    it 'lets one person in per link' do
      invitation = issue

      user = sign_up(invitation.token)
      expect(user).to be_present
      expect(invitation.reload.user).to eq(user)

      sign_out user
      expect(sign_up(invitation.token, username: 'second')).to be_nil
    end

    it 'keeps the link usable when the form has errors' do
      invitation = issue

      sign_up(invitation.token, username: 'bad name')

      expect(invitation.reload).to be_usable
    end

    it 'refuses expired and revoked links' do
      expired = issue(days: 1)
      revoked = issue
      revoked.destroy!

      travel 2.days do
        expect(sign_up(expired.token)).to be_nil
      end
      expect(sign_up(revoked.token)).to be_nil
    end
  end

  it 'skips approval for invited people' do
    Setting.local_new_user_policy = 'approval'

    expect(sign_up(issue.token)).not_to be_pending_approval
  end

  describe 'administration' do
    it 'shows a new link once' do
      sign_in admin
      post application_settings_invitations_path, params: { days: '30' }
      expect(Invitation.last.expires_at).to be_within(1.minute).of(30.days.from_now)

      get application_settings_user_managements_path
      expect(response.body).to include('invite=')
      get application_settings_user_managements_path
      expect(response.body).not_to include('invite=')
    end

    it 'revokes a link' do
      invitation = issue
      sign_in admin

      delete application_settings_invitation_path(invitation)

      expect(Invitation.exists?(invitation.id)).to be(false)
    end

    it 'is for administrators only' do
      sign_in create(:user)

      post application_settings_invitations_path, params: { days: '7' }

      expect(Invitation.count).to eq(0)
    end
  end
end
