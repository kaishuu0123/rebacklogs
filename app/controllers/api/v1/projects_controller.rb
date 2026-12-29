class Api::V1::ProjectsController < Api::V1::BaseController
  def index
    render json: reader.projects
  end

  def show
    render json: reader.project(params[:prefix])
  end
end
