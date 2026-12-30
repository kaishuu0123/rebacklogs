class Api::V1::TicketsController < Api::V1::BaseController
  def index
    render json: reader.tickets(params.permit(*Api::TicketSearch::FILTERS, custom_fields: {}))
  end

  def show
    render json: reader.ticket(params[:number])
  end

  def create
    render json: writer.create_ticket(input), status: :created
  end

  def update
    render json: writer.update_ticket(params[:number], input)
  end

  def comment
    render json: writer.create_comment(params[:number], input['body']), status: :created
  end

  def history
    render json: reader.history(params[:number])
  end
end
