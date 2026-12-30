# 同時編集の検知に使うバージョン番号。
# 項目が実際に変わる保存のときだけ上げる。touch では上がらない
# (Rails の lock_version は touch でも上がるため、使わない)
module GenerationNumbered
  extend ActiveSupport::Concern

  IGNORED_ATTRIBUTES = %w[created_at updated_at generation_number].freeze

  included do
    before_update :bump_generation_number
  end

  # バージョンが generation のときの状態から、いままでに変わった項目を返す。
  # { 項目 => [そのときの値, いまの値] }。履歴から引けなければ nil
  def changes_since_generation(generation)
    base = state_at_generation(generation)
    return unless base

    # 履歴では、JSON の列は文字列で残っている
    base = base.merge('custom_values' => Ticket.custom_values_from_history(base['custom_values'])) if has_attribute?(:custom_values)

    (attributes.keys - IGNORED_ATTRIBUTES).each_with_object({}) do |key, result|
      result[key] = [base[key], self[key]] if base[key] != self[key]
    end
  end

  private

  def bump_generation_number
    # 並び順は、値が同じでも変更として残ることがあるので、値を比べる
    changed = changes_to_save.except(*IGNORED_ATTRIBUTES).any? { |_, (before, after)| before != after }
    return unless changed

    self.generation_number += 1
  end

  # 履歴には「変更する前の状態」が残っているので、新しい順にたどる
  def state_at_generation(generation)
    versions.reorder(id: :desc).each do |version|
      next if version.object.blank?

      state = PaperTrail.serializer.load(version.object)
      return state if state['generation_number'] == generation
    end
    nil
  end
end
