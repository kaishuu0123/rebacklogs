require 'rails_helper'

RSpec.describe 'Attachments', type: :request do
  let(:user) { create(:user) }
  let!(:project) { create(:project) }
  let!(:status) { create(:project_ticket_status, project: project) }
  let!(:story) { create(:story, project: project, project_ticket_status: status) }
  let(:role) { :project_member }

  before do
    Setting.installed = true
    group = create(:group)
    group.group_users.create!(user: user)
    project.group_projects.create!(group: group, role: role)
    sign_in user
  end

  def upload(name: 'memo.html', body: '<script>alert(1)</script>', type: 'text/html', ticket: story)
    file = Rack::Test::UploadedFile.new(StringIO.new(body), type, original_filename: name)
    post "/projects/#{project.id}/stories/#{ticket.id}/attachments.json", params: { file: file }
  end

  def png
    "\x89PNG\r\n\x1A\n\x00\x00\x00\rIHDR".b
  end

  it 'adds a file and lists it in the ticket' do
    upload(name: '画面 1.png', body: png, type: 'image/png')

    expect(response).to have_http_status(:created)
    expect(response.parsed_body['filename']).to eq('画面 1.png')

    get project_story_path(project, story, format: :json)
    expect(response.parsed_body['attachments'].pluck('filename')).to eq(['画面 1.png'])
    expect(response.parsed_body['attachment_max_bytes']).to eq(20.megabytes)
  end

  it 'does not raise the generation number' do
    expect { upload }.not_to(change { story.reload.generation_number })
  end

  it 'shows images in place but makes other files downloads' do
    upload(name: 'a.png', body: png, type: 'image/png')
    get response.parsed_body['url']
    expect(response.media_type).to eq('image/png')
    expect(response.headers['Content-Disposition']).to start_with('inline')

    upload
    get response.parsed_body['url']
    expect(response.media_type).to eq('application/octet-stream')
    expect(response.headers['Content-Disposition']).to start_with('attachment')
  end

  it 'does not let people outside the project read it' do
    upload
    url = response.parsed_body['url']

    sign_in create(:user)
    get url
    expect(response).not_to have_http_status(:ok)

    sign_out :user
    get url
    expect(response).not_to have_http_status(:ok)
  end

  it 'refuses a file over the limit' do
    Setting.attachment_max_megabytes = 1
    upload(body: 'a' * (1.megabyte + 1))

    expect(response).to have_http_status(:content_too_large)
    expect(story.files.count).to eq(0)
  end

  it 'refuses a file once the total limit is reached' do
    Setting.attachment_total_max_megabytes = 1
    upload(body: 'a' * 600.kilobytes)
    expect(response).to have_http_status(:created)

    upload(body: 'a' * 600.kilobytes)

    expect(response).to have_http_status(:unprocessable_content)
    expect(response.parsed_body['error']).to eq('storage_full')
    expect(story.files.count).to eq(1)
  end

  it 'deletes a file, only through its own ticket' do
    other = create(:story, project: project, project_ticket_status: status)
    upload
    id = response.parsed_body['id']

    delete "/projects/#{project.id}/stories/#{other.id}/attachments/#{id}.json"
    expect(response).to have_http_status(:not_found)

    delete "/projects/#{project.id}/stories/#{story.id}/attachments/#{id}.json"
    expect(response).to have_http_status(:no_content)
    expect(story.files.reload.count).to eq(0)
  end

  it 'is read only for viewers and archived projects' do
    project.group_projects.update_all(role: GroupProject.roles[:project_viewer])
    upload
    expect(response).to have_http_status(:forbidden)

    project.group_projects.update_all(role: GroupProject.roles[:project_member])
    project.update!(archived_at: Time.current)
    upload
    expect(response).to have_http_status(:forbidden)
  end

  it 'keeps who added and who removed a file' do
    upload
    id = response.parsed_body['id']
    delete "/projects/#{project.id}/stories/#{story.id}/attachments/#{id}.json"

    versions = PaperTrail::Version.where(item_type: 'ActiveStorage::Attachment', item_id: id).order(:id)
    expect(versions.pluck(:event, :whodunnit)).to eq([['create', user.id.to_s], ['destroy', user.id.to_s]])
    expect(PaperTrail.serializer.load(versions.last.object_changes)['filename']).to eq(['memo.html', nil])
  end

  it 'does not record icons' do
    expect { user.image.attach(io: StringIO.new(png), filename: 'me.png') }
      .not_to(change { PaperTrail::Version.where(item_type: 'ActiveStorage::Attachment').count })
  end

  it 'removes the history with the project' do
    upload
    expect { project.destroy_with_contents! }
      .to change { PaperTrail::Version.where(item_type: 'ActiveStorage::Attachment').count }.to(0)
  end

  it 'removes the files with the project' do
    upload
    expect { project.destroy_with_contents! }.to have_enqueued_job(ActiveStorage::PurgeJob)
  end

  describe 'icons' do
    before do
      user.image.attach(io: StringIO.new(png), filename: 'me.png', content_type: 'image/png')
      project.image.attach(io: StringIO.new(png), filename: 'p.png', content_type: 'image/png')
    end

    it 'are served by URL' do
      expect(user.user_image_url).to start_with("/icons/users/#{user.id}?v=")
      get user.user_image_url
      expect(response.media_type).to eq('image/png')

      get project.project_image_url
      expect(response.media_type).to eq('image/png')
    end

    it 'fall back to the generated picture when the file is gone' do
      user.image.blob.service.delete(user.image.blob.key)
      project.image.blob.service.delete(project.image.blob.key)

      get user.user_image_url
      expect(response.media_type).to eq('image/png')
      expect(response.headers['Cache-Control']).not_to include('max-age=31556952')

      get project.project_image_url
      expect(response.media_type).to eq('image/svg+xml')
    end

    it 'hides the icon of a project from outsiders' do
      sign_in create(:user)
      get project.project_image_url
      expect(response).not_to have_http_status(:ok)
    end
  end
end
