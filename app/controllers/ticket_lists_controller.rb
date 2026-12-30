# チケット一覧の画面と、その検索、まとめて変える操作
class TicketListsController < ApplicationController
  before_action :set_project
  before_action :set_paper_trail_whodunnit, only: :bulk

  # 文字の検索は重くなりうるので、1 人あたりの回数と 1 回の時間を抑える
  rate_limit to: 60, within: 1.minute, by: -> { current_user.id }, if: -> { request.format.json? },
             with: -> { render json: { error: 'rate_limited' }, status: :too_many_requests }

  TIMEOUT_MS = 3000

  def show
    respond_to do |format|
      format.html
      format.json { search }
    end
  end

  # tickets: [{ id, generation_number }]。変える項目は、空文字なら「外す」
  def bulk
    generations = params.permit(tickets: [:id, :generation_number]).fetch(:tickets, [])
                        .to_h { |row| [row[:id].to_i, row[:generation_number].to_i] }
    update = TicketBulkUpdate.new(@project, generations, params.permit(*TicketBulkUpdate::FIELDS).to_h)
    update.tickets.each { |ticket| authorize! :manage, ticket }

    render json: { updated: update.call }
  rescue TicketBulkUpdate::Conflict => e
    render json: { error: 'conflict', numbers: e.numbers }, status: :conflict
  rescue TicketBulkUpdate::Invalid => e
    render json: { error: e.message }, status: :unprocessable_content
  end

  private

  def set_project
    @project = Project.find(params[:project_id])
    authorize! :read, @project
  end

  def search
    filter = TicketFilter.new(@project, TicketFilter.parse(params[:c], @project), current_user)
    Ticket.transaction do
      Ticket.connection.execute("SET LOCAL statement_timeout = #{TIMEOUT_MS}")
      @result = filter.page(params[:page], sort: params[:sort], direction: params[:dir])
      ActiveRecord::Associations::Preloader.new(records: @result[:tickets], associations: %i[project project_ticket_status assignee]).call
    end
    # タスクの Sprint とカテゴリは、親のストーリーから引く
    parent_ids = @result[:tickets].filter_map(&:ticket_id)
    @parents = Story.where(id: parent_ids).index_by(&:id)
    owners = @result[:tickets].map { |ticket| ticket.is_a?(Task) ? @parents[ticket.ticket_id] : ticket }.compact
    ActiveRecord::Associations::Preloader.new(records: owners, associations: %i[sprint project_ticket_category]).call

    render :show
  rescue ActiveRecord::QueryCanceled
    render json: { error: 'timeout' }, status: :service_unavailable
  end
end
