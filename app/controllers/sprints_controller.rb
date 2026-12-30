class SprintsController < ApplicationController
  CLOSED_PER_PAGE = 10

  load_and_authorize_resource

  before_action :set_sprint, only: [
    :show, :kanban, :kanban_api, :update
  ]

  def index
    authorize! :read, Project.find(params[:project_id])
    @sprints = Sprint.opening.order(:created_at).where(project: params[:project_id])
    @stories_in_backlogs = Story.where(project: params[:project_id], sprint: nil).order(:sort_order)
  end

  def closed_sprints
    authorize! :read, Project.find(params[:project_id])
    scope = Sprint.closed.where(project: params[:project_id])
    @total = scope.count
    @per_page = CLOSED_PER_PAGE
    # 再開して最後のページが空になっても、ある分の最後を返す
    @page = params[:page].to_i.clamp(1, [(@total.to_f / @per_page).ceil, 1].max)
    @sprints = scope.order(created_at: :desc, id: :desc)
                    .offset((@page - 1) * @per_page).limit(@per_page)
                    .includes(stories: [:project, :project_ticket_category])
    @velocity = Sprint.velocity(params[:project_id])
  end

  def show
  end

  def kanban
  end

  def kanban_api
  end

  def create
    @sprint = Sprint.new(sprint_params)
    if @sprint.save
      render :show, status: :ok, location: [@sprint.project, @sprint]
    else
      render json: @sprint.errors, status: :unprocessable_entity
    end
  end

  def update
    if @sprint.update(sprint_params.except(:project_id))
      render :show, status: :ok, location: [@sprint.project, @sprint]
    else
      render json: @sprint.errors, status: :unprocessable_entity
    end
  end

  def destroy
  end

  private

  def sprint_params
    params.permit(:project_id, :closed, :title, :start_datetime, :end_datetime)
  end

  def set_sprint
    @sprint = Sprint.find(params[:id])
  end
end
