require 'rails_helper'

RSpec.describe 'Custom fields', type: :request do
  let(:user) { create(:user) }
  let!(:project) { create(:project) }
  let!(:status) { create(:project_ticket_status, project: project) }
  let!(:story) { create(:story, project: project, project_ticket_status: status) }
  let(:role) { :project_admin }

  before do
    Setting.installed = true
    group = create(:group)
    group.group_users.create!(user: user)
    project.group_projects.create!(group: group, role: role)
    sign_in user
  end

  def field(type, **options)
    project.custom_fields.create!(title: "#{type} field", field_type: type, **options)
  end

  def save_values(values, generation: nil)
    patch project_story_path(project, story, format: :json),
          params: { custom_values: values, generation_number: generation }.compact, as: :json
    story.reload
  end

  describe 'definitions' do
    it 'lets a project admin add, rename and delete them' do
      post project_custom_fields_path(project, format: :json), params: { title: ' Env ', field_type: 'select', options: ['prod', '', 'prod', 'dev'] }, as: :json
      expect(response).to have_http_status(:created)
      created = project.custom_fields.sole
      expect(created.slice(:title, :options)).to eq('title' => 'Env', 'options' => %w[prod dev])

      patch project_custom_field_path(project, created, format: :json), params: { title: 'Environment', options: ['prod'] }, as: :json
      expect(created.reload.title).to eq('Environment')

      delete project_custom_field_path(project, created, format: :json)
      expect(project.custom_fields).to be_empty
    end

    it 'does not let the type change' do
      number = field('number')

      patch project_custom_field_path(project, number, format: :json), params: { field_type: 'text' }, as: :json

      expect(response).to have_http_status(:unprocessable_content)
      expect(number.reload.field_type).to eq('number')
    end

    it 'counts the tickets using one, and removes their values with it' do
      text = field('text')
      save_values({ text.id => 'hello' })

      get project_custom_fields_path(project, format: :json)
      expect(response.parsed_body.first['used_count']).to eq(1)

      delete project_custom_field_path(project, text, format: :json)
      expect(story.reload.custom_values).to eq({})
    end

    context 'as a member' do
      let(:role) { :project_member }

      it 'can read them but not add them' do
        post project_custom_fields_path(project, format: :json), params: { title: 'x', field_type: 'text' }, as: :json
        expect(project.custom_fields).to be_empty

        get project_custom_fields_path(project, format: :json)
        expect(response).to have_http_status(:ok)
      end
    end
  end

  describe 'values' do
    let!(:number) { field('number') }
    let!(:date) { field('date') }
    let!(:choice) { field('select', options: %w[a b]) }

    it 'keeps the other values, and removes one that is emptied' do
      save_values({ number.id => '2.50', date.id => '2026-12-31' })
      save_values({ choice.id => 'a', date.id => '' })

      expect(story.custom_values).to eq(number.id.to_s => '2.5', choice.id.to_s => 'a')
    end

    it 'refuses a value of the wrong kind, and a field of another project' do
      other = create(:project).custom_fields.create!(title: 'other', field_type: 'text')

      [{ number.id => 'many' }, { date.id => '2026-02-30' }, { choice.id => 'c' }, { other.id => 'x' }].each do |values|
        save_values(values)
        expect(response).to have_http_status(:unprocessable_content)
      end
      expect(story.custom_values).to eq({})
    end

    it 'records the change by field name, and takes part in conflict detection' do
      save_values({ number.id => '1' })
      generation = story.generation_number
      save_values({ number.id => '2' }, generation: generation)

      get project_story_path(project, story, format: :json)
      expect(response.parsed_body['histories'].last['changes']).to eq([{ 'attribute' => 'number field', 'custom' => true, 'before' => '1', 'after' => '2' }])

      save_values({ number.id => '3' }, generation: generation)
      expect(response).to have_http_status(:conflict)
    end
  end

  it 'is deleted with the project' do
    field('text')

    project.destroy_with_contents!

    expect(CustomField.count).to eq(0)
  end
end

RSpec.describe 'Custom fields in searches and the API', type: :request do
  let(:user) { create(:user) }
  let!(:project) { create(:project, ticket_prefix: 'CF') }
  let!(:status) { create(:project_ticket_status, project: project) }
  let!(:number) { project.custom_fields.create!(title: 'Hours', field_type: 'number') }
  let!(:choice) { project.custom_fields.create!(title: 'Env', field_type: 'select', options: %w[prod dev]) }
  let!(:small) { create(:story, project: project, project_ticket_status: status, custom_values: { number.id.to_s => '2', choice.id.to_s => 'prod' }) }
  let!(:big) { create(:story, project: project, project_ticket_status: status, custom_values: { number.id.to_s => '10' }) }

  before do
    Setting.installed = true
    group = create(:group)
    group.group_users.create!(user: user)
    project.group_projects.create!(group: group, role: :project_member)
    sign_in user
  end

  def search(field, op, *values)
    get project_tickets_path(project, format: :json), params: { c: { "cf_#{field.id}" => { op: op, v: values } } }
    response.parsed_body['tickets'].pluck('id')
  end

  it 'narrows the ticket list, comparing numbers as numbers' do
    expect(search(number, 'gte', '3')).to eq([big.id])
    expect(search(number, 'lte', '3')).to eq([small.id])
    expect(search(choice, 'in', 'prod')).to eq([small.id])
    expect(search(choice, 'blank')).to eq([big.id])
    # 型に合わない値の行は、絞らない
    expect(search(number, 'eq', 'abc')).to contain_exactly(small.id, big.id)
  end

  describe 'over the API' do
    let(:token) { AccessToken.issue(user: user, name: 'spec', expiry: '30', abilities: %w[projects:read tickets:write], all_projects: true).token }
    let(:headers) { { 'Authorization' => "Bearer #{token}" } }

    it 'reads, writes and searches them by name' do
      get '/api/v1/projects/CF', headers: headers
      expect(response.parsed_body['custom_fields'].last).to eq('id' => choice.id, 'name' => 'Env', 'type' => 'select', 'choices' => %w[prod dev])

      patch "/api/v1/tickets/#{big.ticket_number_with_ticket_prefix}", headers: headers, as: :json,
            params: { custom_fields: { 'env' => 'dev', 'Hours' => nil }, generation_number: big.generation_number }
      expect(response.parsed_body['custom_fields']).to eq([{ 'id' => choice.id, 'name' => 'Env', 'value' => 'dev' }])

      get '/api/v1/tickets', params: { custom_fields: { 'Env' => 'dev' } }, headers: headers
      expect(response.parsed_body['tickets'].pluck('number')).to eq([big.ticket_number_with_ticket_prefix])

      get "/api/v1/tickets/#{big.ticket_number_with_ticket_prefix}/history", headers: headers
      expect(response.parsed_body['history'].last['changes']).to include('field' => 'Env', 'before' => nil, 'after' => 'dev')
    end

    it 'says what a field accepts' do
      patch "/api/v1/tickets/#{big.ticket_number_with_ticket_prefix}", headers: headers, as: :json,
            params: { custom_fields: { 'Env' => 'qa' }, generation_number: big.generation_number }

      expect(response).to have_http_status(:unprocessable_content)
      expect(response.body).to include('prod')
    end
  end
end
