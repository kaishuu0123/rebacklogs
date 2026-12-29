require 'rails_helper'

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
RSpec.describe AccessToken, type: :model do
  include ActiveSupport::Testing::TimeHelpers

  let(:user) { create(:user) }

  def issue(**options)
    described_class.issue(user: user, name: 'script', expiry: '90', abilities: ['tickets:read'], all_projects: true, **options)
  end

  it 'keeps only the digest of a token starting with rbl_' do
    access_token = issue

    expect(access_token.token).to match(/\Arbl_[A-Za-z0-9]{32}\z/)
    expect(access_token.reload.attributes.values).not_to include(access_token.token)
    expect(described_class.authenticate(access_token.token)).to eq(access_token)
  end

  it 'adds the read ability that a write ability needs' do
    expect(issue(abilities: ['comments:write']).abilities).to eq(%w[tickets:read comments:write])
  end

  it 'refuses unknown abilities, none at all, and an empty choice of projects' do
    expect(issue(abilities: ['admin'])).not_to be_persisted
    expect(issue(abilities: [''])).not_to be_persisted
    expect(issue(all_projects: false, project_ids: [])).not_to be_persisted
  end

  it 'stays limited when the chosen project is gone' do
    access_token = issue(all_projects: false, project_ids: [123])

    expect(access_token.covers_project?(123)).to be(true)
    expect(access_token.covers_project?(456)).to be(false)
  end

  it 'stops working when it expires' do
    access_token = issue(expiry: '30')

    travel 31.days do
      expect(described_class.authenticate(access_token.token)).to be_nil
    end
    expect(issue(expiry: 'never').expires_at).to be_nil
  end

  it 'stops working when the owner cannot sign in' do
    access_token = issue
    user.update_column(:pending_approval, true)

    expect(described_class.authenticate(access_token.token)).to be_nil
  end

  it 'records when it was used' do
    access_token = issue

    described_class.authenticate(access_token.token)

    expect(access_token.reload.last_used_at).to be_within(1.minute).of(Time.current)
  end

  it 'goes away with its owner' do
    issue

    expect { user.destroy! }.to change(described_class, :count).by(-1)
  end
end
