class ProjectTicketStatusesController < ApplicationController
  include Reorderable

  authorize_resource

  before_action :set_project_ticket_status, only: [
    :show, :update, :destroy
  ]

  def index
    authorize! :read, Project.find(params[:project_id])
    @project_ticket_statuses = ProjectTicketStatus.where(project_id: params[:project_id]).order(:sort_order)
  end

  def show
    authorize! :read, @project_ticket_status
  end

  def create
    @project_ticket_status = ProjectTicketStatus.new(project_ticket_status_params)
    authorize! :manage, @project_ticket_status

    respond_to do |format|
      if @project_ticket_status.save
        format.json { render :show, status: :created, location: [@project_ticket_status.project, @project_ticket_status] }
      else
        format.json { render json: @project_ticket_status.errors, status: :unprocessable_entity }
      end
    end
  end

  def update
    authorize! :manage, @project_ticket_status

    respond_to do |format|
      if @project_ticket_status.update(project_ticket_status_params.except(:project_id))
        format.json { render :show, status: :created, location: [@project_ticket_status.project, @project_ticket_status] }
      else
        format.json { render json: @project_ticket_status.errors, status: :unprocessable_entity }
      end
    end
  end

  def destroy
    authorize! :manage, @project_ticket_status
    respond_to do |format|
      if @project_ticket_status.destroy
        format.json { head :no_content }
      else
        format.json { render json: { error: 'in_use' }, status: :unprocessable_entity }
      end
    end
  end

  private

  def project_ticket_status_params
    params.permit(
      :title, :sort_order, :project_id, :is_done
    )
  end

  def set_project_ticket_status
    @project_ticket_status = ProjectTicketStatus.find(params[:id])
  end
end