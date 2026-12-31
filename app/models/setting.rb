# == Schema Information
#
# Table name: settings
#
#  id         :bigint           not null, primary key
#  value      :text
#  var        :string           not null
#  created_at :datetime         not null
#  updated_at :datetime         not null
#
# Indexes
#
#  index_settings_on_var  (var) UNIQUE
#

# RailsSettings Model
class Setting < RailsSettings::Base
  cache_prefix { 'v2' }

  # Define your fields
  # field :host, type: :string, default: "http://localhost:3000"
  # field :default_locale, default: "en", type: :string
  # field :confirmable_enable, default: "0", type: :boolean
  # field :admin_emails, default: "admin@rubyonrails.org", type: :array
  # field :omniauth_google_client_id, default: (ENV["OMNIAUTH_GOOGLE_CLIENT_ID"] || ""), type: :string, readonly: true
  # field :omniauth_google_client_secret, default: (ENV["OMNIAUTH_GOOGLE_CLIENT_SECRET"] || ""), type: :string, readonly: true

  field :installed, type: :boolean, default: false

  # ローカル認証で新しい人が来たときの扱い。空なら、だれでも登録できる(NewUserPolicy)
  field :local_new_user_policy, type: :string, default: ''

  field :site_title, type: :string, default: ''

  field :head_custom_script, type: :string, default: ''
  field :body_custom_script, type: :string, default: ''

  field :theme_name, type: :string, default: ''

  # このサイトの URL。コールバック URL を作るのに使う。空なら、要求の URL を使う
  field :site_url, type: :string, default: ''

  # 添付ファイル 1 つの大きさの上限(MB)
  field :attachment_max_megabytes, type: :integer, default: 20

  # 添付とアイコンを合わせた上限(MB)。0 なら制限しない
  field :attachment_total_max_megabytes, type: :integer, default: 0

  def self.attachment_max_bytes
    attachment_max_megabytes.megabytes
  end
end
