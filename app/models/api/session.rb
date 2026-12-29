# 1 回の要求の、だれが何をできるか。API と MCP で共通
# できることは、トークンのアビリティと対象プロジェクト、本人の役割の、弱いほう
class Api::Session
  attr_reader :token, :base_url

  def initialize(token, base_url:)
    @token = token
    @base_url = base_url
  end

  def user
    token.user
  end

  def ability
    @ability ||= Ability.new(user)
  end

  def require!(*needed)
    missing = needed.reject { |name| token.can?(name) }
    return if missing.empty?

    raise Api::Error.new(:forbidden, 'missing_ability', "This token needs the ability: #{missing.join(', ')}.",
                         required: missing, abilities: token.abilities)
  end

  # 本人が読めて、トークンの対象になっているプロジェクト
  def projects
    scope = Project.where(id: Project.accessible_by(ability, :read).select(:id))
    token.all_projects? ? scope : scope.where(id: token.project_ids)
  end

  def project!(prefix)
    projects.find_by(ticket_prefix: prefix.to_s) || raise(Api::Error.not_found("Project #{prefix}"))
  end

  # "REEN-2" の形の番号で引く。ストーリーもタスクも同じ
  def ticket!(number)
    prefix, _, sequence = number.to_s.rpartition('-')
    project = projects.find_by(ticket_prefix: prefix)
    ticket = project && sequence.match?(/\A\d+\z/) && Ticket.find_by(project_id: project.id, ticket_number: sequence.to_i)
    ticket || raise(Api::Error.not_found("Ticket #{number}"))
  end

  def sprint!(id)
    Sprint.find_by(id: id, project_id: projects.select(:id)) || raise(Api::Error.not_found("Sprint #{id}"))
  end
end
