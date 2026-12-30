# 読む操作。API のコントローラーと MCP の道具の両方が使う
class Api::Reader
  def initialize(session)
    @session = session
  end

  def projects
    session.require!('projects:read')

    { projects: session.projects.order(:title).map { |project| Api::Presenter.project(project) } }
  end

  # チケットを作るときや絞るときに選べる値
  def project(prefix)
    session.require!('projects:read')
    project = session.project!(prefix)
    # メンバーの一覧は、画面と同じく、公開プロジェクトを見に来ただけの人には出さない
    members = session.ability.can?(:users, project) ? project.users.order(:username) : []

    Api::Presenter.project(project).merge(
      description: project.body,
      statuses: project.project_ticket_statuses.order(:sort_order).map { |status| Api::Presenter.reference(status).merge(done: status.is_done) },
      categories: project.project_ticket_categories.order(:sort_order).map { |category| Api::Presenter.reference(category) },
      members: members.map { |user| Api::Presenter.reference(user, :username) },
      custom_fields: project.custom_fields.order(:sort_order, :id).map { |field| Api::Presenter.custom_field(field) },
      open_sprints: project.sprints.opening.map { |sprint| Api::Presenter.sprint(sprint) }
    )
  end

  # 新しい順。closed を指定しなければ、閉じたものも返す
  def sprints(prefix, closed: nil)
    session.require!('projects:read')
    project = session.project!(prefix)
    sprints = project.sprints.reorder(created_at: :desc, id: :desc)
    closed = ActiveModel::Type::Boolean.new.cast(closed)
    sprints = sprints.where(closed: closed) unless closed.nil?

    { sprints: sprints.map { |sprint| Api::Presenter.sprint(sprint) } }
  end

  # 閉じた Sprint の完了ポイント。全部を新しい順に返し、平均は直近のぶん
  def velocity(prefix)
    session.require!('projects:read', 'tickets:read')
    velocity = Sprint.velocity(session.project!(prefix).id)

    { average: velocity[:average], average_of: [velocity[:sprints].size, Sprint::VELOCITY_SPRINTS].min,
      sprints: velocity[:sprints].map { |sprint, points| Api::Presenter.sprint(sprint).merge(done_points: points) } }
  end

  # ストーリーと進み具合
  def sprint(id)
    session.require!('projects:read', 'tickets:read')
    sprint = session.sprint!(id)
    stories = sprint.stories.includes(:project, :project_ticket_status, :assignee,
                                      tasks: %i[project project_ticket_status assignee]).to_a
    done = stories.select(&:is_done)

    Api::Presenter.sprint(sprint).merge(
      progress: { stories: stories.size, done_stories: done.size,
                  points: stories.sum(0.0) { |story| story.point.to_f }, done_points: done.sum(0.0) { |story| story.point.to_f } },
      stories: stories.map do |story|
        Api::Presenter.ticket_summary(story).merge(points: story.point, done: story.is_done,
                                                   tasks: story.tasks.map { |task| Api::Presenter.ticket_summary(task) })
      end
    )
  end

  def tickets(filters)
    Api::TicketSearch.new(session, filters).call
  end

  def ticket(number)
    session.require!('tickets:read')
    detail(session.ticket!(number))
  end

  # 書いた直後に返す。書くアビリティは、読むアビリティを含んでいる
  def written_ticket(id)
    detail(Ticket.find(id))
  end

  def history(number)
    session.require!('tickets:read')
    ticket = session.ticket!(number)

    { number: Api::Presenter.number(ticket), history: Api::TicketHistory.new(ticket).entries }
  end

  private

  attr_reader :session

  def detail(ticket)
    story = ticket.is_a?(Task) ? ticket.story : ticket

    Api::Presenter.ticket_summary(ticket).merge(
      project: Api::Presenter.project(ticket.project),
      body: ticket.body,
      category: Api::Presenter.reference(story&.project_ticket_category),
      sprint: Api::Presenter.sprint(story&.sprint),
      points: ticket.point,
      done: ticket.is_done,
      tags: ticket.tags.order(:name).map(&:name),
      custom_fields: custom_values_of(ticket),
      story: (Api::Presenter.ticket_summary(story) if ticket.is_a?(Task) && story),
      tasks: (ticket.is_a?(Story) ? ticket.tasks.map { |task| Api::Presenter.ticket_summary(task) } : []),
      comments: comments_of(ticket),
      generation_number: ticket.generation_number,
      created_by: ticket.created_user_by&.username,
      created_at: ticket.created_at,
      updated_at: ticket.updated_at,
      url: "#{session.base_url}/tickets/#{Api::Presenter.number(ticket)}"
    )
  end

  def custom_values_of(ticket)
    ticket.project.custom_fields.order(:sort_order, :id).filter_map do |field|
      value = ticket.custom_values[field.id.to_s]
      value && { id: field.id, name: field.title, value: value }
    end
  end

  def comments_of(ticket)
    ticket.comments.includes(:user).order(:created_at, :id).map do |comment|
      { id: comment.id, author: comment.user.username, body: comment.body, created_at: comment.created_at }
    end
  end
end
