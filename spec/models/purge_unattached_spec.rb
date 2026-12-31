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
    attached.update!(content_type: 'image/png') # アイコンには画像しか付けられない
    create(:user).image.attach(attached)

    expect(UnattachedFiles.purge(2.days.ago)).to have_attributes(deleted: 1, failed: 0)
    expect(ActiveStorage::Blob.where(id: [old.id, recent.id, attached.id]).pluck(:id)).to contain_exactly(recent.id, attached.id)
    expect(old.service.exist?(old.key)).to be(false)
  end

  it 'deletes files left behind by a ticket that no longer exists' do
    project = create(:project)
    status = create(:project_ticket_status, project: project)
    story = create(:story, project: project, project_ticket_status: status)
    left = blob(3.days.ago)
    kept = blob(3.days.ago)
    story.files.attach(kept)
    gone = create(:story, project: project, project_ticket_status: status)
    gone.files.attach(left)
    Ticket.unscoped.where(id: gone.id).delete_all

    expect(UnattachedFiles.summary).to eq(count: 1, bytes: 1)
    expect(UnattachedFiles.purge).to have_attributes(deleted: 1, failed: 0)
    expect(ActiveStorage::Blob.where(id: [left.id, kept.id])).to contain_exactly(kept)
    expect(ActiveStorage::Attachment.where(record_type: 'Ticket').pluck(:blob_id)).to eq([kept.id])
  end

  it 'goes on when a file cannot be deleted' do
    blob(3.days.ago)
    blob(3.days.ago)
    calls = 0
    allow_any_instance_of(ActiveStorage::Blob).to receive(:purge) { raise 'unreachable' if (calls += 1) == 1 }

    expect(UnattachedFiles.purge).to have_attributes(deleted: 1, failed: 1)
  end
end
