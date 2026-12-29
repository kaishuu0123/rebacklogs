# SAML のやりとりで、一度しか受け付けないもの
# == Schema Information
#
# Table name: saml_messages
#
#  id         :bigint           not null, primary key
#  expires_at :datetime         not null
#  key        :string           not null
#
# Indexes
#
#  index_saml_messages_on_key  (key) UNIQUE
#
class SamlMessage < ApplicationRecord
  # 要求を出してから、IdP でログインし終えるまでの時間
  REQUEST_LIFETIME = 10.minutes

  def self.issue_request(id)
    where(expires_at: ..Time.current).delete_all
    create!(key: "request:#{id}", expires_at: REQUEST_LIFETIME.from_now)
  end

  # こちらが出した、まだ使っていない要求なら true
  def self.consume_request(id)
    where(key: "request:#{id}", expires_at: Time.current..).delete_all == 1
  end

  # はじめて見るアサーションなら true。使える期限が過ぎるまで覚えておく
  def self.remember_assertion(id, not_on_or_after)
    return false if id.blank?

    expires_at = (not_on_or_after || 1.day.from_now) + 5.minutes
    insert({ key: "assertion:#{id}", expires_at: expires_at }, unique_by: :key).rows.any?
  end
end
