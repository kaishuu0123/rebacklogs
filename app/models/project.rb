# == Schema Information
#
# Table name: projects
#
#  id            :bigint           not null, primary key
#  archived_at   :datetime
#  body          :text
#  is_public     :boolean          default(FALSE)
#  ticket_prefix :string           not null
#  title         :string
#  created_at    :datetime         not null
#  updated_at    :datetime         not null
#
# Indexes
#
#  index_projects_on_ticket_prefix  (ticket_prefix) UNIQUE
#

class Project < ApplicationRecord
  has_many :group_projects, dependent: :destroy
  has_many :groups, through: :group_projects
  has_many :users, -> { distinct }, through: :groups
  has_many :sprints, -> { order(created_at: :asc) }
  has_many :project_ticket_statuses
  has_many :project_ticket_categories
  has_many :tags
  has_many :custom_fields
  has_one_attached :image
  include IconImage

  validates :title, presence: true
  validates :ticket_prefix, presence: true, uniqueness: true, format: { with: /[a-zA-Z]/}

  scope :archived, -> { where.not(archived_at: nil) }
  scope :not_archived, -> { where(archived_at: nil) }

  def archived?
    archived_at.present?
  end

  scope :search_by_keyword, -> (keywords) {
    if keywords.present?
      columns = %i[title body]
      where(keywords.split(/[[:space:]]/).reject(&:empty?).map { |keyword|
        columns.map { |a| arel_table[a].matches("%#{keyword}%") }.inject(:or)
      }.inject(:and))
    end
  }

  # 中身ごと消す。コールバックを通すと、消すそばから通知と履歴が増えるので、まとめて消す
  def destroy_with_contents!
    transaction do
      mine = Ticket.unscoped.where(project_id: id)
      ticket_ids = mine.pluck(:id)
      attachments = ActiveStorage::Attachment.where(record_type: 'Ticket', record_id: ticket_ids).to_a
      Comment.where(ticket_id: ticket_ids).delete_all
      AttachmentHistory.delete_for(ticket_ids)
      TagTicket.where(ticket_id: ticket_ids).or(TagTicket.where(tag_id: tags.select(:id))).delete_all
      PaperTrail::Version.where(item_type: 'Ticket', item_id: ticket_ids).delete_all
      # タスクはストーリーを参照しているので、先に外す
      Ticket.unscoped.where(ticket_id: ticket_ids).update_all(ticket_id: nil)
      mine.delete_all
      [Tag, Sprint, ProjectTicketStatus, ProjectTicketCategory, CustomField, GroupProject].each do |model|
        model.where(project_id: id).delete_all
      end
      reload.destroy!
      # 置いたファイルは、消すことが決まってから消す
      ActiveRecord.after_all_transactions_commit { attachments.each(&:purge_later) }
    end
  end

  # 画像がなければ、頭文字の絵をそのまま埋め込む(小さいので)
  def project_image_url
    return Rails.application.routes.url_helpers.project_icon_path(id, v: image.blob.id) if image.attached?

    generated_image_url
  end

  # 画像を登録していないときの絵。data: の URL
  def generated_image_url
    InitialAvatar.avatar_data_uri(title.chars.first, size: 64)
  end
end
