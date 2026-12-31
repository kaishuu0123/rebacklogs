require 'rails_helper'

RSpec.describe 'Icons', type: :request do
  let(:user) { create(:user) }
  let(:script) { '<!DOCTYPE html><script>alert(1)</script>' }
  let(:png) { "\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR".b }

  before { sign_in user }

  def upload(name, type, body)
    path = File.join(Dir.mktmpdir, name)
    File.binwrite(path, body)
    Rack::Test::UploadedFile.new(path, type)
  end

  it '画像は、そのまま返す' do
    patch '/profiles', params: { user: { image: upload('a.png', 'image/png', png) } }
    get "/icons/users/#{user.id}"

    expect(response.media_type).to eq 'image/png'
    expect(response.body.b).to eq png
  end

  { 'a.html' => 'text/html', 'a.svg' => 'image/svg+xml', 'a.png' => 'image/png' }.each do |name, type|
    it "中身が画像でない #{name} は、受け付けない" do
      patch '/profiles', params: { user: { image: upload(name, type, script) } }

      expect(user.reload.image).not_to be_attached
    end
  end

  it '10MB を超える画像は、受け付けない' do
    patch '/profiles', params: { user: { image: upload('a.png', 'image/png', png + ('a' * 10.megabytes)) } }

    expect(user.reload.image).not_to be_attached
    expect(response.body).to include(I18n.t('message.icon_too_large', max: 10))
  end

  it '全体の上限に達していると、受け付けない' do
    Setting.attachment_total_max_megabytes = 1
    ActiveStorage::Blob.create_and_upload!(io: StringIO.new('a' * 1.megabyte), filename: 'x.txt')

    patch '/profiles', params: { user: { image: upload('a.png', 'image/png', png) } }

    expect(user.reload.image).not_to be_attached
  end

  it 'プロジェクトのアイコンも、画像だけを受け付ける' do
    project = create(:project)
    project.image.attach(io: StringIO.new(script), filename: 'a.html', content_type: 'text/html')

    expect(project.errors).not_to be_empty
    expect(project.reload.image).not_to be_attached
  end

  it '前から置いてある画像以外のファイルは、返さない' do
    blob = ActiveStorage::Blob.create_and_upload!(io: StringIO.new(script), filename: 'a.html', content_type: 'text/html')
    ActiveStorage::Attachment.insert!({ name: 'image', record_type: 'User', record_id: user.id, blob_id: blob.id })

    get "/icons/users/#{user.id}"

    expect(response.media_type).not_to eq 'text/html'
    expect(response.body).not_to include('<script')
  end
end
