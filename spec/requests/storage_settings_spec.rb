require 'rails_helper'

# 管理画面の、ファイルの保存先
RSpec.describe 'Storage settings', type: :request do
  let(:admin) { create(:admin_user) }
  let(:s3) { { bucket: 'files', region: 'ap-northeast-1', access_key_id: 'AKIA', secret: 'very-secret' } }

  before do
    Setting.installed = true
    allow_any_instance_of(StorageService).to receive(:test_connection!)
    sign_in admin
  end

  # 切り替えはプロセス全体に効くので、ほかの例に残さない
  after do
    StorageService.delete_all
    StorageSwitch.ensure_current!
  end

  def save(kind, values = {}, max: '20')
    patch application_settings_storage_path, params: { kind: kind, max_megabytes: max, kind => values }
  end

  it 'saves the total limit, and empty means no limit' do
    patch application_settings_storage_path, params: { kind: 'disk', max_megabytes: '20', total_max_megabytes: '500' }
    expect(Setting.attachment_total_max_megabytes).to eq(500)

    get application_settings_storage_path
    expect(response.body).to include('value="500"')

    patch application_settings_storage_path, params: { kind: 'disk', max_megabytes: '20', total_max_megabytes: '' }
    expect(Setting.attachment_total_max_megabytes).to eq(0)
  end

  it 'is for administrators only' do
    sign_in create(:user)
    save('s3', s3)

    expect(StorageService.count).to eq(0)
  end

  it 'switches without a restart and never shows the secret again' do
    get application_settings_storage_path
    expect(response).to have_http_status(:ok)

    save('s3', s3)
    expect(response).to redirect_to(application_settings_storage_path)
    expect(ActiveStorage::Blob.service.name).to eq(:s3_1)
    expect(StorageService.current.read_attribute_before_type_cast(:secret)).not_to include('very-secret')

    get application_settings_storage_path
    expect(response.body).to include('AKIA')
    expect(response.body).not_to include('very-secret')

    save('disk')
    expect(ActiveStorage::Blob.service.name).to eq(:test)
  end

  it 'keeps a used location and adds another when the location changes' do
    save('s3', s3)
    ActiveStorage::Blob.create!(filename: 'a.txt', byte_size: 1, checksum: 'x', service_name: 's3_1')

    # 鍵だけの変更は、同じ行を直す。空の秘密は、前のまま
    save('s3', s3.merge(access_key_id: 'AKIB', secret: ''))
    expect(StorageService.find_by(name: 's3_1')).to have_attributes(secret: 'very-secret')
    expect(StorageService.where(kind: 's3').count).to eq(1)

    save('s3', s3.merge(bucket: 'other', secret: ''))
    expect(StorageService.current).to have_attributes(name: 's3_2', secret: 'very-secret')
    expect(ActiveStorage::Blob.services.fetch(:s3_1).bucket.name).to eq('files')
  end

  it 'does not switch when the values are wrong or the connection fails' do
    save('s3', s3.merge(bucket: ''))
    expect(response).to have_http_status(:unprocessable_content)

    save('s3', s3, max: '0')
    expect(response).to have_http_status(:unprocessable_content)

    allow_any_instance_of(StorageService).to receive(:test_connection!).and_raise('access denied')
    save('s3', s3)
    expect(response.body).to include('access denied')
    expect(StorageService.count).to eq(0)
  end

  it 'takes only service account keys for GCS' do
    save('gcs', { bucket: 'files', secret: { type: 'external_account' }.to_json })

    expect(response).to have_http_status(:unprocessable_content)
    expect(StorageService.count).to eq(0)
  end

  it 'tries the connection without saving' do
    post application_settings_storage_test_path, params: { kind: 's3', s3: s3 }

    expect(response.parsed_body['ok']).to be(true)
    expect(StorageService.count).to eq(0)
  end

  it 'changes the size limit' do
    save('disk', {}, max: '5')

    expect(Setting.attachment_max_bytes).to eq(5.megabytes)
  end

  describe 'unused files' do
    let!(:unused) do
      ActiveStorage::Blob.create_and_upload!(io: StringIO.new('x'), filename: 'x.txt')
                         .tap { |blob| blob.update!(created_at: 3.days.ago) }
    end

    it 'shows how many there are and deletes them' do
      get application_settings_storage_path
      expect(response.body).to include(application_settings_storage_unattached_path)

      delete application_settings_storage_unattached_path
      expect(response).to redirect_to(application_settings_storage_path)
      expect(ActiveStorage::Blob.exists?(unused.id)).to be(false)

      get application_settings_storage_path
      expect(response.body).not_to include(application_settings_storage_unattached_path)
    end

    it 'cannot be deleted by other users' do
      sign_in create(:user)
      delete application_settings_storage_unattached_path

      expect(ActiveStorage::Blob.exists?(unused.id)).to be(true)
    end
  end
end
