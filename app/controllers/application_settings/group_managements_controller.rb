class ApplicationSettings::GroupManagementsController < ApplicationController
  authorize_resource class: false

  GROUP_PER_PAGE = 25

  def index
    @show_personal = params[:personal] == '1'
    groups = Group.includes(:group_projects, group_users: :user).order(:created_at, :id)
    groups = groups.where(personal_user_id: nil) unless @show_personal
    @groups = groups.page(params[:page]).per(GROUP_PER_PAGE)
  end
end
