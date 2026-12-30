require 'rails_helper'

RSpec.describe '個人設定とログインまわりの画面', type: :request do
  let(:user) { create(:user) }

  %w[ja en].each do |locale|
    it "#{locale} で訳の抜けがない" do
      headers = { 'Accept-Language' => locale }
      [new_user_registration_path, new_user_password_path, edit_user_password_path(reset_password_token: 'x')].each do |path|
        get path, headers: headers
        expect(response.body).not_to match(/translation.missing/i), path
      end
      sign_in user
      get profiles_path, headers: headers
      expect(response.body).not_to match(/translation.missing/i)
    end
  end

  it 'サイト名がタブの名前になる' do
    Setting.site_title = 'チーム開発'
    get new_user_session_path
    expect(response.body).to include('<title>チーム開発</title>')
  end
end
