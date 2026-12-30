# プロジェクトごとの項目。決めるのは名前と型(選択のときは値の一覧)だけ
# == Schema Information
#
# Table name: custom_fields
#
#  id         :bigint           not null, primary key
#  field_type :string           not null
#  options    :string           default([]), not null, is an Array
#  sort_order :integer          default(0), not null
#  title      :string           not null
#  created_at :datetime         not null
#  updated_at :datetime         not null
#  project_id :bigint           not null
#
# Indexes
#
#  index_custom_fields_on_project_id  (project_id)
#
# Foreign Keys
#
#  fk_rails_...  (project_id => projects.id)
#
class CustomField < ApplicationRecord
  TYPES = %w[text number select date].freeze
  MAX_TEXT = 1000

  belongs_to :project

  normalizes :title, with: ->(value) { value.strip }
  before_validation :clean_options
  before_create -> { self.sort_order = (self.class.where(project_id: project_id).maximum(:sort_order) || 0) + 1 }

  validates :title, presence: true, length: { maximum: 100 }, uniqueness: { scope: :project_id }
  validates :field_type, inclusion: { in: TYPES }
  validates :options, presence: true, if: :select?
  # 入っている値の意味が変わるので、型はあとから変えられない
  validate :field_type_is_fixed, on: :update

  def select?
    field_type == 'select'
  end

  # 値を保存する形(文字列)にする。型に合わなければ nil
  def cast(value)
    text = value.to_s.strip
    case field_type
    when 'text' then text if text.length <= MAX_TEXT
    when 'number' then cast_number(text)
    when 'date' then cast_date(text)
    when 'select' then text if options.include?(text)
    end
  end

  # この項目に値が入っているチケット
  def tickets
    Ticket.unscoped.where(project_id: project_id).where('jsonb_exists(tickets.custom_values, ?)', id.to_s)
  end

  # 値ごと消す。バージョンと履歴は進めない(項目そのものがなくなるため)
  def destroy_with_values!
    transaction do
      tickets.update_all(['custom_values = custom_values - ?', id.to_s])
      destroy!
    end
  end

  private

  def cast_number(text)
    number = Float(text, exception: false)
    return unless number&.finite?

    number == number.to_i ? number.to_i.to_s : number.to_s
  end

  def cast_date(text)
    Date.iso8601(text).iso8601 if text.match?(/\A\d{4}-\d{2}-\d{2}\z/)
  rescue Date::Error
    nil
  end

  def clean_options
    self.options = select? ? Array(options).map { |option| option.to_s.strip }.compact_blank.uniq : []
  end

  def field_type_is_fixed
    errors.add(:field_type, :invalid) if field_type_changed?
  end
end
