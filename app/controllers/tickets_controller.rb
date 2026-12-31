class TicketsController < ApplicationController
  wrap_parameters false
  authorize_resource

  before_action :set_paper_trail_whodunnit
  before_action :set_ticket, only: [:show, :update, :destroy]

  def index
  end

  def show
    authorize! :read, @ticket
  end

  def create
    @ticket = ticket_type.new(ticket_params.except(:tags, :custom_values))
    authorize! :manage, @ticket
    @ticket.merge_custom_values(ticket_params[:custom_values]) if ticket_params[:custom_values]

    if @ticket.project_ticket_status.blank?
      @ticket.project_ticket_status = @ticket.project.project_ticket_statuses.order(:sort_order).first
    end

    if ticket_params[:tags].class == Array
      (ticket_params[:tags] || []).each do |tag|
        @ticket.tags << Tag.find_or_create_by!(name: tag[:name], project_id: ticket_params[:project_id])
      end
    end

    respond_to do |format|
      if @ticket.save
        @ticket.update row_order_position: :first
        format.json { render :show, status: :ok, location: [@ticket.project, @ticket] }
      else
        format.json { render json: @ticket.errors, status: :unprocessable_entity }
      end
    end
  end

  # generation_number を送ると、そのバージョンのあとにだれかが変えていた場合は保存せず 409 を返す
  def update
    authorize! :manage, @ticket

    saved = false
    conflict = nil
    # バージョンを比べてから保存するまで、ほかの保存が割り込まないように行をロックする
    Ticket.transaction do
      @ticket.lock!
      if outdated?
        conflict = conflict_payload
      else
        @ticket.merge_custom_values(ticket_params[:custom_values]) if ticket_params[:custom_values]
        saved = @ticket.update(ticket_params.except(:tags, :project_id, :custom_values))
      end
    end

    if conflict
      render json: conflict, status: :conflict
    elsif saved
      render :show, status: :ok, location: [@ticket.project, @ticket]
    else
      render json: @ticket.errors, status: :unprocessable_entity
    end
  end

  def destroy
    authorize! :manage, @ticket
    destroyed = @ticket.destroy

    respond_to do |format|
      format.json do
        if destroyed
          head :no_content
        else
          # 削除を断るのは、ストーリーにタスクが残っているときだけ
          render json: { error: 'has_tasks' }, status: :unprocessable_content
        end
      end
    end
  end

  private

  def ticket_params
    params.permit(
      :title, :body, :project_id, :sprint_id, :row_order_position,
      :story_id, :project_ticket_status_id, :project_ticket_category_id,
      :assignee_id, :point, tags: [:id, :name, :project_id], custom_values: {}
    )
  end

  def ticket_type
    params.fetch(:type)
  end

  def set_ticket
    @ticket = ticket_type.find(params[:id])
  end

  def outdated?
    params[:generation_number].present? && params[:generation_number].to_i != @ticket.generation_number
  end

  # changes は、送られてきたバージョンのあとに変わった項目。履歴から引けなければ null
  def conflict_payload
    changes = @ticket.changes_since_generation(params[:generation_number].to_i)
    last_version = @ticket.versions.where(event: 'update').reorder(id: :desc).first

    {
      error: 'conflict',
      ticket_number: @ticket.ticket_number_with_ticket_prefix,
      changes: changes&.flat_map { |key, (before, after)| helpers.describe_changes(key, before, after, @ticket.project_id) },
      current: @ticket.slice(:generation_number, :title, :body),
      changed_by: User.find_by(id: last_version&.whodunnit)&.username,
      changed_at: last_version&.created_at
    }
  end
end
