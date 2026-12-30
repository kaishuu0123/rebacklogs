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
      expect(response.parsed_body['histories'].last['changes']).to eq([{ 'attribute' => 'number field', 'before' => '1', 'after' => '2' }])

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
