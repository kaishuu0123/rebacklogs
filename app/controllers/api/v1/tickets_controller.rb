class Api::V1::TicketsController < Api::V1::BaseController
  def index
    render json: reader.tickets(params.permit(*Api::TicketSearch::FILTERS))
  end

  def show
    render json: reader.ticket(params[:number])
  end

  def history
    render json: reader.history(params[:number])
  end
end
