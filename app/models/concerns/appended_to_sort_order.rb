# 並び順を指定せずに作ったものは、一番後ろに置く
module AppendedToSortOrder
  extend ActiveSupport::Concern

  included do
    before_create do
      self.sort_order ||= self.class.where(project_id: project_id).maximum(:sort_order).to_i + 1
    end
  end
end
