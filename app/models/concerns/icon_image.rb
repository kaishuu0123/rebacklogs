# ユーザーとプロジェクトのアイコン。そのまま画面に返すので、画像だけを受け付ける。
# HTML や SVG を返すと、中のスクリプトがこのサイトのものとして動く
module IconImage
  extend ActiveSupport::Concern

  TYPES = %w[image/png image/jpeg image/gif image/webp].freeze
  MAX_BYTES = 10.megabytes

  included do
    validate :image_must_be_a_picture
  end

  private

  # content_type は、Active Storage がファイルの中身から判定したもの
  def image_must_be_a_picture
    blob = attachment_changes['image'].try(:blob)
    return if blob.nil?

    if !TYPES.include?(blob.content_type)
      errors.add(:base, I18n.t('message.icon_type_not_allowed'))
    elsif blob.byte_size > MAX_BYTES
      errors.add(:base, I18n.t('message.icon_too_large', max: MAX_BYTES / 1.megabyte))
    elsif StorageQuota.exceeded_by?(blob.byte_size)
      errors.add(:base, I18n.t('message.storage_full'))
    end
  end
end
