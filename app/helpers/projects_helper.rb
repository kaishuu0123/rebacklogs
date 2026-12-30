module ProjectsHelper
  # React の画面に渡す、自分にできること
  def project_access(project)
    {
      canWrite: can?(:create, Story.new(project: project)),
      canAdmin: can?(:update, project),
      archived: project.archived?,
      userId: current_user.id
    }
  end

end
