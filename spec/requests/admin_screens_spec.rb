require 'rails_helper'

RSpec.describe 'Admin screens', type: :request do
  let!(:admin) { create(:user, username: 'root').tap { |u| u.add_role(:system_admin) } }
  let!(:sato) { create(:user, username: 'sato', email: 'sato@example.com') }

  before { sign_in admin }

  describe 'users' do
    it 'checks only the administrator role for an administrator' do
      get edit_application_settings_user_management_path(admin)
      checked = Nokogiri::HTML(response.body).css('input[name="user[role]"][checked]').map { |input| input['value'] }
      expect(checked).to eq(['system_admin'])
    end

    it 'searches by name or email' do
      get application_settings_user_managements_path, params: { q: 'SATO@' }
      rows = Nokogiri::HTML(response.body).css('tbody').text
      expect(rows).to include('sato@example.com')
      expect(rows).not_to include(admin.email)
    end

    it 'sorts by the chosen column' do
      get application_settings_user_managements_path, params: { sort: 'username', direction: 'desc' }
      names = Nokogiri::HTML(response.body).css('tbody tr td:first-child a').map { |a| a.text.strip }
      expect(names).to eq(%w[sato root])

      get application_settings_user_managements_path, params: { sort: 'role' }
      expect(response).to have_http_status(:ok)
    end

    it 'saves the profile and the role together' do
      patch application_settings_user_management_path(sato),
            params: { user: { username: 'sato2', email: 'sato2@example.com', role: 'system_admin' } }

      expect(sato.reload).to have_attributes(username: 'sato2', email: 'sato2@example.com')
      expect(sato.has_role?(:system_admin)).to be(true)
      expect(sato.personal_group.name).to eq('sato2')
    end

    it 'saves nothing when the profile is invalid' do
      patch application_settings_user_management_path(sato), params: { user: { username: 'root', role: 'system_admin' } }

      expect(response).to have_http_status(:unprocessable_content)
      expect(sato.reload.has_role?(:system_admin)).to be(false)
    end

    it 'keeps the last system administrator' do
      patch application_settings_user_management_path(admin), params: { user: { role: 'system_member' } }
      expect(admin.reload.has_role?(:system_admin)).to be(true)

      delete application_settings_user_management_path(admin)
      expect(User.exists?(admin.id)).to be(true)
    end

    it 'deletes a user from a form' do
      get application_settings_user_managements_path
      expect(response.body).to include(%(action="#{application_settings_user_management_path(sato)}"))

      delete application_settings_user_management_path(sato)
      expect(User.exists?(sato.id)).to be(false)
    end
  end

  describe 'groups' do
    let!(:group) do
      Group.create!(name: 'sales').tap { |g| g.group_users.create!(user: sato) }
    end

    it 'lists every group, personal ones only on request' do
      get application_settings_group_managements_path
      expect(response.body).to include('sales')
      expect(response.body).not_to include(application_settings_group_management_path(sato.personal_group))

      get application_settings_group_managements_path, params: { personal: '1' }
      expect(response.body).to include(application_settings_group_management_path(sato.personal_group))
    end

    it 'opens the group detail with the admin sidebar and returns there' do
      get application_settings_group_management_path(group)
      expect(response.body).to include(application_settings_user_managements_path)

      delete group_path(group), headers: { 'HTTP_REFERER' => application_settings_group_management_url(group) }
      expect(response).to redirect_to(application_settings_group_managements_path)
    end

    it 'does not show the admin sidebar to others' do
      sign_out admin
      sign_in sato
      get application_settings_group_management_path(group)

      expect(response).to have_http_status(:ok)
      expect(response.body).not_to include(application_settings_user_managements_path)
    end
  end
end
