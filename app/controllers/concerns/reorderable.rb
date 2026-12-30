# 設定の一覧(カテゴリ、ステータス)を、送られた id の順に並べ替える
module Reorderable
  extend ActiveSupport::Concern

  def reorder
    project = Project.find(params[:project_id])
    authorize! :manage, project

    records = controller_name.classify.constantize.where(project_id: project.id)
    ids = Array(params[:ids]).map(&:to_i)
    # ほかの人が足したり消したりした後の古い一覧では並べ替えない
    return head :conflict unless ids.sort == records.ids.sort

    records.transaction do
      ids.each.with_index(1) { |id, order| records.find(id).update!(sort_order: order) }
    end
    head :no_content
  end
end
