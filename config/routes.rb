Rails.application.routes.draw do
  devise_for :users, controllers: { omniauth_callbacks: 'omniauth_callbacks', registrations: 'registrations' }
  # OmniAuth認証後、email入力を求める処理のため。
  match '/users/:id/finish_signup' => 'omniauth_finished#finish_signup', via: %i[get patch], as: :finish_signup

  # For details on the DSL available within this file, see https://guides.rubyonrails.org/routing.html

  root to: 'projects#index'

  # 添付ファイルとアイコン。権限を確かめて返す(Active Storage の既定のルートは使わない)
  get '/attachments/:id/:filename', to: 'attachments#show', as: 'attachment_file',
                                    constraints: { filename: %r{[^/]+} }, format: false
  get '/icons/users/:id', to: 'icons#user', as: 'user_icon'
  get '/icons/projects/:id', to: 'icons#project', as: 'project_icon'
  # チケットの全画面
  get '/tickets/:ticket_number', to: 'projects#show_with_ticket_number', as: 'ticket',
                                 ticket_number: /[A-Za-z]+-[0-9]+/
  # 以前の URL。貼ってあるリンクが切れないように転送する
  get '/:ticket_number', to: redirect('/tickets/%{ticket_number}'), ticket_number: /[A-Za-z]+-[0-9]+/

  # MCP (Streamable HTTP)。認証はアクセストークンだけ
  match '/mcp', to: 'mcp#handle', via: %i[get post delete]

  resources :projects do
    resources :sprints, constraints: { format: :json }
    # チケット一覧(HTML)と、その検索(JSON)
    get 'tickets', to: 'ticket_lists#show'
    patch 'tickets/bulk', to: 'ticket_lists#bulk'
    get '/api/closed_sprints', to: 'sprints#closed_sprints', as: 'closed_sprints_api'
    get '/sprints/:id/kanban', to: 'sprints#kanban', as: 'sprint_kanban'
    get '/sprints/:id/kanban/api', to: 'sprints#kanban_api'

    resources :project_ticket_categories, constraints: { format: :json } do
      patch :reorder, on: :collection
    end
    resources :project_ticket_statuses, constraints: { format: :json } do
      patch :reorder, on: :collection
    end

    resources :custom_fields, only: [:index, :create, :update, :destroy], constraints: { format: :json } do
      patch :reorder, on: :collection
    end

    resources :stories, controller: :tickets, type: Story, constraints: { format: :json } do
      resources :comments
      # タグは 1 件ずつ足し引きする(一覧を丸ごと送ると、同時に足した相手のぶんが消える)
      member do
        post 'tags', to: 'ticket_tags#create'
        delete 'tags', to: 'ticket_tags#destroy'
        post 'attachments', to: 'ticket_attachments#create'
        delete 'attachments/:attachment_id', to: 'ticket_attachments#destroy'
      end
    end
    resources :tasks, controller: :tickets, type: Task, constraints: { format: :json } do
      resources :comments
      member do
        post 'tags', to: 'ticket_tags#create'
        delete 'tags', to: 'ticket_tags#destroy'
        post 'attachments', to: 'ticket_attachments#create'
        delete 'attachments/:attachment_id', to: 'ticket_attachments#destroy'
      end
    end
    member do
      get 'closed_sprints'
      get 'settings'

      get 'users'
      get 'groups'
      get 'project_tags'

      patch 'archive'
      patch 'unarchive'

      post 'add_group'
      patch 'update_group/:group_id', action: 'update_group'
      delete 'delete_group/:group_id', action: 'delete_group'
      delete 'delete_image'
    end
  end

  get '/groups_by_name', to: 'groups#search_by_name'
  resources :groups, only: [:index, :show, :create, :update, :destroy] do
    member do
      post 'members', action: 'add_member'
      patch 'members/:user_id', action: 'update_member', as: 'member'
      delete 'members/:user_id', action: 'remove_member'
    end
  end

  resources :access_tokens, only: [:index, :new, :create, :destroy] do
    get 'created', on: :collection
  end

  namespace :api do
    namespace :v1, defaults: { format: :json } do
      resources :projects, only: [:index, :show], param: :prefix do
        resources :sprints, only: :index
        get 'velocity', on: :member
      end
      resources :sprints, only: :show
      resources :tickets, only: [:index, :show, :create, :update], param: :number do
        get 'history', on: :member
        post 'comments', on: :member, action: :comment
      end
    end
  end

  get '/profiles', to: 'profiles#index'
  patch '/profiles', to: 'profiles#update'
  patch '/profiles/update_password', to: 'profiles#update_password'
  # patch '/profiles/use_gravatar', to: 'profiles#use_gravatar'
  delete '/profiles/image', to: 'profiles#destroy_image'

  namespace :application_settings do
    root to: 'dashboard#index'
    get '/', to: 'dashboard#index'
    post '/', to: 'dashboard#update'

    resources :group_managements, only: :index
    # 詳細と操作は、利用者向けのグループ画面をそのまま使う
    get 'group_managements/:id', to: '/groups#show', as: 'group_management', defaults: { admin: '1' }

    patch 'user_managements/:id/approve', to: 'user_managements#approve', as: 'user_managements_approve'
    delete 'user_managements/:id/destroy_image', to: 'user_managements#destroy_image',
                                                 as: 'user_managements_destroy_image'
    patch 'user_managements/:id/suspend', to: 'user_managements#suspend', as: 'user_managements_suspend'
    patch 'user_managements/:id/resume', to: 'user_managements#resume', as: 'user_managements_resume'
    get 'storage', to: 'storages#show'
    patch 'storage', to: 'storages#update'
    post 'storage/test', to: 'storages#test'
    delete 'storage/unattached', to: 'storages#purge_unattached'
    resources :invitations, only: [:create, :destroy]
    resources :access_tokens, only: [:index, :destroy]
    patch 'external_logins/site_url', to: 'external_logins#site_url', as: 'site_url'
    get 'external_logins/saml/certificate', to: 'external_logins#certificate', as: 'external_login_certificate'
    post 'external_logins/saml/certificate', to: 'external_logins#regenerate_certificate'
    post 'external_logins/saml/metadata', to: 'external_logins#metadata', as: 'external_login_metadata'
    post 'external_logins/oidc/test', to: 'external_logins#test', as: 'external_login_test'
    get 'external_logins/local', to: 'external_logins#edit_local', as: 'local_login'
    patch 'external_logins/local', to: 'external_logins#update_local'
    resources :external_logins, only: [:index, :edit, :update], param: :kind
    resources :user_managements, only: [:index, :edit, :update, :destroy]
  end

  get '/installer', to: 'installer#index', as: 'installer'
  match '/installer', to: 'installer#update', via: %i[post patch]

  get '/health', to: 'health#health'

  # 開発環境でメールを確認するために LetterOpenerWeb エンジンのパスをマウントする
  # これにより以下 URL で開発環境でのメール確認が可能になる
  # http://localhost:3000/letter_opener
  mount LetterOpenerWeb::Engine, at: '/letter_opener' if Rails.env.development?
end
