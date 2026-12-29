# MCP の受け口。中身は API と同じ(Api::Reader / Api::Writer)で、ここは包むだけ
# 要求をまたいで何も覚えない(stateless)。応答は SSE ではなく JSON で返す
class McpController < ActionController::API
  include Api::TokenAuthentication

  wrap_parameters false

  before_action :authenticate_token!

  def handle
    server = Api::McpServer.build(api_session)
    # Host の確認は Rails(config.hosts)に任せる。Origin があるとき(ブラウザから)は、同じオリジンだけ通す
    transport = MCP::Server::Transports::StreamableHTTPTransport.new(
      server, stateless: true, enable_json_response: true, allowed_hosts: [request.env['HTTP_HOST'].to_s.downcase]
    )
    # Rails が読んだあとの本体を、もう一度読めるようにして渡す
    status, headers, body = transport.handle_request(
      Rack::Request.new(request.env.merge('rack.input' => StringIO.new(request.raw_post)))
    )

    headers.each { |name, value| response.set_header(name, value) }
    self.status = status
    self.response_body = body
  end
end
