require 'rails_helper'

RSpec.describe 'カテゴリとステータスの並べ替え', type: :request do
  let(:user)    { create(:user) }
  let(:group)   { create(:group).tap { |g| g.users << user } }
  let(:role)    { :project_admin }
  let(:project) { create(:project).tap { |p| p.group_projects.create!(group: group, role: role) } }

  before { sign_in user }

  %w[category status].each do |kind|
    describe kind do
      let!(:first)  { create(:"project_ticket_#{kind}", project: project, sort_order: 1) }
      let!(:second) { create(:"project_ticket_#{kind}", project: project, sort_order: 2) }
      let(:path)    { "/projects/#{project.id}/project_ticket_#{kind.pluralize}" }
      let(:records) { "ProjectTicket#{kind.capitalize}".constantize.where(project_id: project.id).order(:sort_order) }

      def reorder(ids) = patch("#{path}/reorder", params: { ids: ids }, as: :json)

      it '送った順になる' do
        reorder([second.id, first.id])
        expect(response).to have_http_status(:no_content)
        expect(records.ids).to eq([second.id, first.id])
      end

      it '足りない id では並べ替えない' do
        reorder([second.id])
        expect(response).to have_http_status(:conflict)
        expect(records.ids).to eq([first.id, second.id])
      end

      it '並び順なしで作ると一番後ろになる' do
        post path, params: { title: '追加', project_id: project.id }, as: :json
        expect(records.last.title).to eq('追加')
        expect(records.last.sort_order).to eq(3)
      end

      context '管理者でないメンバー' do
        let(:role) { :project_member }

        it '403 を返す' do
          reorder([second.id, first.id])
          expect(response).to have_http_status(:forbidden)
          expect(records.ids).to eq([first.id, second.id])
        end
      end
    end
  end
end
