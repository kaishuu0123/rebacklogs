# 個人のアクセストークン。API と MCP から、本人として使う
# できることは、トークンのアビリティと対象プロジェクト、本人の役割の、弱いほうになる
# == Schema Information
#
# Table name: access_tokens
#
#  id           :bigint           not null, primary key
#  abilities    :string           default([]), not null, is an Array
#  all_projects :boolean          default(TRUE), not null
#  expires_at   :datetime
#  last_used_at :datetime
#  name         :string           not null
#  project_ids  :bigint           default([]), not null, is an Array
#  token_digest :string           not null
#  created_at   :datetime         not null
#  updated_at   :datetime         not null
#  user_id      :bigint           not null
#
# Indexes
#
#  index_access_tokens_on_token_digest  (token_digest) UNIQUE
#  index_access_tokens_on_user_id       (user_id)
#
# Foreign Keys
#
#  fk_rails_...  (user_id => users.id) ON DELETE => cascade
#
class AccessToken < ApplicationRecord
  PREFIX = 'rbl_'.freeze
  ABILITIES = %w[projects:read tickets:read tickets:write comments:write].freeze
  # 書くアビリティを持つときは、対応する読むアビリティも持つ
  IMPLIED_ABILITIES = { 'tickets:write' => 'tickets:read', 'comments:write' => 'tickets:read' }.freeze
  # 期限の日数。nil は期限なし
  EXPIRY_DAYS = { '30' => 30, '90' => 90, '365' => 365, 'never' => nil }.freeze
  DEFAULT_EXPIRY = '90'.freeze
  # 使うたびに書くと重いので、これより新しければ書き直さない
  LAST_USED_PRECISION = 1.minute

  belongs_to :user

  # 作ったときだけ読める
  attr_reader :token

  before_validation :normalize

  validates :name, presence: true, length: { maximum: 100 }
  validates :abilities, presence: true
  validate :abilities_are_known
  validates :project_ids, presence: true, unless: :all_projects?

  def self.issue(user:, name:, expiry:, abilities:, all_projects:, project_ids: [])
    token = PREFIX + SecureRandom.alphanumeric(32)
    days = EXPIRY_DAYS.fetch(expiry)
    access_token = new(user: user, name: name, abilities: abilities, all_projects: all_projects, project_ids: project_ids,
                       token_digest: digest(token), expires_at: days&.days&.from_now)
    access_token.instance_variable_set(:@token, token)
    access_token.save
    access_token
  end

  # 使えるトークンなら返す。期限切れや、ログインできない人のものは nil
  def self.authenticate(token)
    return unless token.to_s.start_with?(PREFIX)

    access_token = find_by(token_digest: digest(token))
    return unless access_token && !access_token.expired? && access_token.user.active_for_authentication?

    access_token.used!
    access_token
  end

  def self.digest(token)
    Digest::SHA256.hexdigest(token.to_s)
  end

  def expired?
    expires_at.present? && expires_at.past?
  end

  def can?(ability)
    abilities.include?(ability)
  end

  def covers_project?(project_id)
    all_projects? || project_ids.include?(project_id)
  end

  def used!
    update_column(:last_used_at, Time.current) if last_used_at.nil? || last_used_at < LAST_USED_PRECISION.ago
  end

  private

  def normalize
    given = Array(abilities).compact_blank
    given |= given.filter_map { |ability| IMPLIED_ABILITIES[ability] }
    # 画面に出る順にそろえる。知らない値は残して、検証で断る
    self.abilities = (ABILITIES & given) + (given - ABILITIES)
    self.project_ids = all_projects? ? [] : Array(project_ids).compact_blank.uniq
  end

  def abilities_are_known
    errors.add(:abilities, :inclusion) if (abilities - ABILITIES).any?
  end
end
