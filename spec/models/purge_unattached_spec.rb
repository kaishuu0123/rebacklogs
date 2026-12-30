require 'rails_helper'

# どこにも付いていない古いファイルを片付ける
RSpec.describe UnattachedFiles do
  def blob(created_at)
    ActiveStorage::Blob.create_and_upload!(io: StringIO.new('x'), filename: 'x.txt').tap { |b| b.update!(created_at: created_at) }
  end

  it 'deletes only old files that are not attached' do
    old = blob(3.days.ago)
    recent = blob(1.day.ago)
    attached = blob(3.days.ago)
    create(:user).image.attach(attached)

    expect(UnattachedFiles.purge(2.days.ago)).to eq(1)
    expect(ActiveStorage::Blob.where(id: [old.id, recent.id, attached.id]).pluck(:id)).to contain_exactly(recent.id, attached.id)
    expect(old.service.exist?(old.key)).to be(false)
  end
end
