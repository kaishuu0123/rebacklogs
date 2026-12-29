# 招待リンク。1 本で 1 人、1 回だけ使える
# == Schema Information
#
# Table name: invitations
#
#  id            :bigint           not null, primary key
#  expires_at    :datetime         not null
#  token_digest  :string           not null
#  used_at       :datetime
#  created_at    :datetime         not null
#  updated_at    :datetime         not null
#  created_by_id :bigint
#  user_id       :bigint
#
# Indexes
#
#  index_invitations_on_created_by_id  (created_by_id)
#  index_invitations_on_token_digest   (token_digest) UNIQUE
#  index_invitations_on_user_id        (user_id)
#
# Foreign Keys
#
#  fk_rails_...  (created_by_id => users.id) ON DELETE => nullify
#  fk_rails_...  (user_id => users.id) ON DELETE => nullify
#
class Invitation < ApplicationRecord
  EXPIRY_DAYS = [1, 7, 30].freeze
  DEFAULT_EXPIRY_DAYS = 7

  belongs_to :created_by, optional: true, class_name: 'User'
  belongs_to :user, optional: true

  # リンクに入れるトークン。作ったときだけ読める
  attr_reader :token

  scope :usable, -> { where(used_at: nil).where('expires_at > ?', Time.current) }

  def self.issue!(days:, created_by:)
    token = SecureRandom.urlsafe_base64(32)
    invitation = create!(token_digest: digest(token), expires_at: days.days.from_now, created_by: created_by)
    invitation.instance_variable_set(:@token, token)
    invitation
  end

  def self.find_usable(token)
    usable.find_by(token_digest: digest(token)) if token.present?
  end

  def self.digest(token)
    Digest::SHA256.hexdigest(token.to_s)
  end

  def usable?
    used_at.nil? && expires_at.future?
  end

  def use!(user)
    update!(used_at: Time.current, user: user)
  end
end
