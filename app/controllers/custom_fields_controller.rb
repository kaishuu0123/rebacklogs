class CustomFieldsController < ApplicationController
  include Reorderable

  wrap_parameters false
  before_action :set_project
  before_action :set_custom_field, only: [:update, :destroy]

  def index
    authorize! :read, @project
    fields = @project.custom_fields.order(:sort_order, :id)

    # 消すときの確認に、値の入っている件数を出す
    render json: fields.map { |field| payload(field).merge(used_count: field.tickets.count) }
  end

  def create
    field = @project.custom_fields.new(params.permit(:title, :field_type, options: []))
    authorize! :manage, field

    return render json: payload(field), status: :created if field.save

    render json: field.errors, status: :unprocessable_content
  end

  def update
    authorize! :manage, @custom_field

    return render json: payload(@custom_field) if @custom_field.update(params.permit(:title, :field_type, options: []))

    render json: @custom_field.errors, status: :unprocessable_content
  end

  def destroy
    authorize! :manage, @custom_field
    @custom_field.destroy_with_values!

    head :no_content
  end

  private

  def set_project
    @project = Project.find(params[:project_id])
  end

  def set_custom_field
    @custom_field = @project.custom_fields.find(params[:id])
  end

  def payload(field)
    field.slice(:id, :title, :field_type, :options)
  end
end
