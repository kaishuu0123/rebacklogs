require 'rails_helper'

RSpec.describe 'Access tokens', type: :request do
  let(:user) { create(:user) }
  let!(:admin) { create(:admin_user) }

  def create_token(**input)
    post access_tokens_path, params: {
      access_token: { name: 'script', expiry: '90', scope: 'all', abilities: ['tickets:write'], **input }
    }
  end

  def issue_for(owner, name: 'script')
    AccessToken.issue(user: owner, name: name, expiry: '90', abilities: ['tickets:read'], all_projects: true)
  end

  before { sign_in user }

  it 'shows a new token once' do
    create_token
    follow_redirect!
    token = response.body[/rbl_[A-Za-z0-9]{32}/]

    expect(AccessToken.authenticate(token).user).to eq(user)
    expect(AccessToken.last.abilities).to eq(%w[tickets:read tickets:write])

    get created_access_tokens_path
    expect(response).to redirect_to(access_tokens_path)
    get access_tokens_path
    expect(response.body).not_to include(token)
  end

  it 'does not let a project that cannot be seen be chosen' do
    create_token(scope: 'selected', project_ids: [create(:project).id])

    expect(response).to have_http_status(:unprocessable_content)
    expect(AccessToken.count).to eq(0)
  end

  it 'lists and revokes only the own tokens, even for an administrator' do
    others = issue_for(user, name: 'someone elses')
    sign_in admin

    get access_tokens_path
    expect(response.body).not_to include('someone elses')

    delete access_token_path(others)
    expect(response).to have_http_status(:not_found)
    expect(AccessToken.exists?(others.id)).to be(true)
  end

  it 'lets an administrator see and revoke everyones tokens' do
    access_token = issue_for(user, name: 'leaked')
    sign_in admin

    get application_settings_access_tokens_path
    expect(response.body).to include('leaked', user.username)

    delete application_settings_access_token_path(access_token)
    expect(AccessToken.exists?(access_token.id)).to be(false)
  end

  it 'keeps others out of the list of everyones tokens' do
    access_token = issue_for(admin)

    get application_settings_access_tokens_path
    expect(response).to redirect_to(root_path)
    delete application_settings_access_token_path(access_token)

    expect(AccessToken.exists?(access_token.id)).to be(true)
  end
end
