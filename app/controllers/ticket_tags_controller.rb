class TicketTagsController < ApplicationController
  wrap_parameters false

  before_action :set_ticket

  def create
    name = params.require(:name)
    tag = Tag.find_or_create_by!(name: name, project_id: @ticket.project_id)
    @ticket.tag_tickets.find_or_create_by!(tag: tag)
    changed
  end

  def destroy
    tags = Tag.where(name: params.require(:name), project_id: @ticket.project_id)
    @ticket.tag_tickets.where(tag: tags).destroy_all
    changed
  end

  private

  def set_ticket
    @ticket = params.fetch(:type).find_by!(id: params[:id], project_id: params[:project_id])
    authorize! :manage, @ticket
  end

  # バージョンは上げない(タグは衝突の検知に含めない)。ほかの画面には知らせる
  def changed
    @ticket.touch
    head :no_content
  end
end
