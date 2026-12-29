# 外部ログインの接続。種類ごとに 1 つ
# == Schema Information
#
# Table name: auth_connections
#
#  id            :bigint           not null, primary key
#  client_secret :text
#  enabled       :boolean          default(TRUE), not null
#  kind          :string           not null
#  created_at    :datetime         not null
#  updated_at    :datetime         not null
#  client_id     :string
#
# Indexes
#
#  index_auth_connections_on_kind  (kind) UNIQUE
#
class AuthConnection < ApplicationRecord
  KINDS = %w[github google_oauth2].freeze

  encrypts :client_secret

  validates :kind, inclusion: { in: KINDS }, uniqueness: true

  # その種類の接続。まだ保存していなければ、空の 1 行
  def self.for(kind)
    find_or_initialize_by(kind: kind.to_s)
  end

  def self.available
    KINDS.map { |kind| self.for(kind) }.select(&:available?)
  end

  # ログイン画面に出して、使える状態か
  def available?
    enabled? && credentials.values.all?(&:present?)
  end

  # いま効いている値の出どころ。管理画面に値がなければ、環境変数の値を使う
  def source
    return :database if client_id.present?

    :environment if environment[:client_id].present?
  end

  # ID と秘密の値は、必ず同じ出どころから組で取る
  def credentials
    return { client_id: client_id, client_secret: client_secret } if source == :database

    environment
  end

  private

  def environment
    settings = Settings.omniauth&.public_send(kind)
    { client_id: settings&.key.presence, client_secret: settings&.secret.presence }
  end
end
