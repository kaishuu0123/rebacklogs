class Api::V1::SprintsController < Api::V1::BaseController
  def index
    render json: reader.sprints(params[:project_prefix], closed: params[:closed])
  end

  def show
    render json: reader.sprint(params[:id])
  end
end
