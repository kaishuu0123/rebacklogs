require 'rails_helper'

RSpec.describe 'MCP', type: :request do
  let(:user) { create(:user) }
  let!(:project) { create(:project, ticket_prefix: 'MCP', is_public: false) }
  let!(:todo) { create(:project_ticket_status, project: project, title: 'Todo', sort_order: 1) }
  let(:abilities) { %w[projects:read tickets:read tickets:write comments:write] }
  let(:token) { AccessToken.issue(user: user, name: 'spec', expiry: '30', abilities: abilities, all_projects: true).token }

  before do
    group = create(:group)
    group.group_users.create!(user: user)
    project.group_projects.create!(group: group, role: :project_member)
  end

  def headers(extra = {})
    { 'Content-Type' => 'application/json', 'Accept' => 'application/json, text/event-stream',
      'Authorization' => "Bearer #{token}" }.merge(extra)
  end

  def rpc(method, params = {}, extra = {})
    post '/mcp', params: { jsonrpc: '2.0', id: 1, method: method, params: params }.to_json, headers: headers(extra)
    response.parsed_body
  end

  def call_tool(name, arguments = {})
    result = rpc('tools/call', { name: name, arguments: arguments })['result']
    [JSON.parse(result['content'].first['text']), result['isError']]
  end

  it 'introduces itself' do
    body = rpc('initialize', { protocolVersion: '2025-11-25', capabilities: {}, clientInfo: { name: 'spec', version: '1' } })

    expect(response).to have_http_status(:ok)
    expect(body.dig('result', 'serverInfo', 'name')).to eq('rebacklogs')
    expect(body.dig('result', 'instructions')).to include('generation_number')
  end

  it 'lists ten tools and marks the reading ones as read-only' do
    tools = rpc('tools/list').dig('result', 'tools')

    read, write = tools.partition { |tool| tool.dig('annotations', 'readOnlyHint') }
    expect(read.pluck('name')).to contain_exactly('list_projects', 'get_project', 'search_tickets', 'get_ticket', 'get_sprint', 'get_velocity',
                                                  'get_ticket_history')
    expect(write.pluck('name')).to contain_exactly('create_ticket', 'update_ticket', 'add_comment')
    expect(tools.find { |tool| tool['name'] == 'update_ticket' }.dig('inputSchema', 'required')).to include('generation_number')
  end

  # Claude Code が使う、初期化をしないバージョン
  it 'calls a tool with the stateless protocol (2026-07-28)' do
    meta = { 'io.modelcontextprotocol/protocolVersion' => '2026-07-28',
             'io.modelcontextprotocol/clientInfo' => { name: 'spec', version: '1' },
             'io.modelcontextprotocol/clientCapabilities' => {} }
    body = rpc('tools/call', { name: 'list_projects', arguments: {}, _meta: meta },
               'MCP-Protocol-Version' => '2026-07-28', 'Mcp-Method' => 'tools/call', 'Mcp-Name' => 'list_projects')

    expect(response).to have_http_status(:ok)
    expect(JSON.parse(body.dig('result', 'content', 0, 'text'))['projects'].pluck('prefix')).to eq(['MCP'])
  end

  it 'refuses a request without a token' do
    post '/mcp', params: {}.to_json, headers: headers.except('Authorization')

    expect(response).to have_http_status(:unauthorized)
  end

  it 'takes the token from X-Rebacklogs-Token behind Basic auth' do
    body = rpc('tools/list', {}, 'Authorization' => 'Basic dXNlcjpwYXNz', 'X-Rebacklogs-Token' => token)

    expect(body.dig('result', 'tools').size).to eq(10)
  end

  it 'refuses a page on another origin' do
    rpc('tools/list', {}, 'Origin' => 'https://evil.example.com')

    expect(response).to have_http_status(:forbidden)
  end

  it 'creates a story with tasks, changes it and comments' do
    story, = call_tool('create_ticket', { project: 'MCP', title: 'Sign in', tasks: [{ title: 'Form', assignee: 'me' }] })
    expect(story['tasks'].pluck('title')).to eq(['Form'])

    changed, error = call_tool('update_ticket', { number: story['number'], generation_number: story['generation_number'], title: 'Sign up' })
    expect(error).to be(false)
    expect(changed['title']).to eq('Sign up')

    call_tool('add_comment', { number: story['number'], body: 'Done the form' })
    read, = call_tool('get_ticket', { number: story['number'] })
    expect(read['comments'].pluck('body')).to eq(['Done the form'])
  end

  it 'returns the choices when a value is unknown' do
    result, error = call_tool('create_ticket', { project: 'MCP', title: 'x', status: 'Nope' })

    expect(error).to be(true)
    expect(result).to include('error' => 'unknown_value', 'choices' => ['Todo'])
  end

  context 'with a read-only token' do
    let(:abilities) { %w[tickets:read] }

    it 'says which ability is missing' do
      result, error = call_tool('create_ticket', { project: 'MCP', title: 'x' })

      expect(error).to be(true)
      expect(result).to include('error' => 'missing_ability', 'required' => ['tickets:write'])
      expect(Ticket.count).to eq(0)
    end
  end
end
