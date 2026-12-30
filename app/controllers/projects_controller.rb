class ProjectsController < ApplicationController
  skip_authorization_check only: [:new, :create]
  load_and_authorize_resource except: [:new, :create]

  before_action :set_project, only: [
    :show, :edit, :update,
    :settings,
    :users,
    :groups, :add_group, :update_group, :delete_group,
    :delete_image,
    :destroy,
    :archive, :unarchive,
    :project_tags
  ]

  PROJECT_PER_PAGE = 25
  SORTS = {
    'updated' => { updated_at: :desc },
    'title' => { title: :asc },
    'created' => { created_at: :desc }
  }.freeze

  def index
    @sort = SORTS.key?(params[:sort]) ? params[:sort] : 'updated'
    @include_archived = params[:archived] == '1'
    @projects = @projects.not_archived unless @include_archived
    @projects = @projects.order(SORTS[@sort]).search_by_keyword(params[:keywords]).page(params[:page]).per(PROJECT_PER_PAGE)
    @opening_sprint_counts = Sprint.opening.where(project_id: @projects.map(&:id)).group(:project_id).count
    # 自分が属している自身のプロジェクトがない場合には作成を促すメッセージを表示するためのフラグ
    # 表示中のページや検索結果ではなく、所属の全体で判定する
    @is_not_exits_own_project = !GroupProject.exists?(group_id: current_user.group_ids)
  end

  def show
    @opening_sprints = @project.sprints.opening
  end

  def new
    @project = Project.new
  end

  # 編集は設定の「一般」にまとめた。古い URL はそちらへ送る
  def edit
    redirect_to settings_project_path(@project)
  end

  def create
    ActiveRecord::Base.transaction do
      @project = Project.new(project_params)
      @project.save!
      @project.group_projects.create!(
        project: @project,
        group: current_user.personal_group!,
        role: :project_admin
      )
      MasterTicketStatus.all.each do |status|
        ProjectTicketStatus.create(
          project: @project,
          title: status.title,
          sort_order: status.sort_order,
          is_done: status.is_done
        )
      end
      MasterTicketCategory.all.each do |category|
        ProjectTicketCategory.create(
          project: @project,
          title: category.title,
          sort_order: category.sort_order,
          color: category.color
        )
      end
    rescue ActiveRecord::RecordInvalid
      respond_to do |format|
        format.html { render :new }
      end
      return
    end

    redirect_to projects_path, notice: 'Project was successfully created.'
  end

  def update
    respond_to do |format|
      if @project.update(project_params)
        format.html { redirect_to projects_path, notice: 'Project was successfully updated.' }
        format.json { render :show, status: :ok, location: @project }
      else
        format.html { redirect_to settings_project_path(@project), alert: @project.errors.full_messages.to_sentence }
        format.json { render json: @project.errors, status: :unprocessable_entity }
      end
    end
  end

  def show_with_ticket_number
    ticket_number = params[:ticket_number]

    if ticket_number.match(/([A-Za-z]+)-([0-9]+)/)
      ticket_prefix = Regexp.last_match(1)
      ticket_id = Regexp.last_match(2)
      project = Project.find_by(ticket_prefix: ticket_prefix)
      ticket = Ticket.find_by(project: project, ticket_number: ticket_id)

      # 閲覧権限がない場合は、存在しない場合と同じ応答にする
      ticket = nil unless ticket && can?(:read, project)

      redirect_to(root_path, alert: t('message.ticket_not_found', ticket_number: ticket_number, default: "Ticket #{ticket_number} not Found")) && return if ticket.blank?

      return render_full_screen(project, ticket)
    end

    redirect_to(root_path, alert: t('message.ticket_not_found', ticket_number: ticket_number, default: "Ticket #{ticket_number} not Found"))
  end

  # 取り違えないように、プロジェクト名を打ってもらう
  def destroy
    unless params[:confirm_title] == @project.title
      return render json: { error: t('message.project_title_mismatch') }, status: :unprocessable_content
    end

    @project.destroy_with_contents!

    head :no_content
  end

  def closed_sprints
  end

  def archive
    @project.update!(archived_at: Time.current) unless @project.archived?

    redirect_to settings_project_path(@project), notice: t('message.project_archived')
  end

  def unarchive
    @project.update!(archived_at: nil)

    redirect_back_or_to settings_project_path(@project), notice: t('message.project_unarchived')
  end

  def settings
  end

  def users
    @users = @project.users
  end

  def groups
    @links = @project.group_projects.includes(group: { group_users: :user }).order(:created_at, :id)
  end

  def add_group
    group = Group.find(params[:group_id])
    return head :forbidden unless current_user.can_add_to_project?(group)

    link = @project.group_projects.create(group: group, **role_params)
    return head :unprocessable_content unless link.persisted?

    head :no_content
  end

  def update_group
    link = @project.group_projects.find_by!(group_id: params[:group_id])

    if link.update(role_params)
      head :no_content
    else
      render json: { error: link.errors.full_messages.first }, status: :unprocessable_content
    end
  end

  def delete_group
    link = @project.group_projects.find_by!(group_id: params[:group_id])

    if link.destroy
      head :no_content
    else
      render json: { error: link.errors.full_messages.first }, status: :unprocessable_content
    end
  end

  def delete_image
    @project.image.purge

    head :no_content
  end

  def project_tags
    @tags = Tag.where(project: @project)
  end

  private

  def project_params
    params.fetch(:project, {}).permit(:title, :body, :ticket_prefix, :is_public, :image)
  end

  # 知らない役割は無視せず、既定値にもしない
  def role_params
    return {} if params[:role].blank?

    role = params[:role].to_s
    raise ActionController::BadRequest unless GroupProject.roles.key?(role)

    { role: role }
  end

  def set_project
    @project = Project.find(params[:id])
  end

  # チケットだけを全画面で出す。下に敷く一覧は、タスクなら Sprint のカンバン、ほかはバックログ
  def render_full_screen(project, ticket)
    @project = project
    @full_ticket = {
      type: ticket.type == 'Task' ? 'tasks' : 'stories',
      id: ticket.id,
      number: ticket.ticket_number_with_ticket_prefix
    }

    @sprint = ticket.story&.sprint if ticket.type == 'Task'
    if @sprint
      @list_path = project_sprint_kanban_path(project, @sprint)
      render 'sprints/kanban'
    else
      @list_path = project_path(project)
      @opening_sprints = project.sprints.opening
      render 'projects/show'
    end
  end
end
