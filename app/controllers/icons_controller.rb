# ユーザーとプロジェクトのアイコン。画面に埋め込まず、URL で返す。
# URL には版(blob の id)が付くので、長くキャッシュしてよい
class IconsController < ApplicationController
  # 利用者のアイコンは、ログインした人ならだれでも見られる
  skip_authorization_check only: :user

  def user
    send_icon(User.find(params[:id]))
  end

  def project
    project = Project.find(params[:id])
    authorize! :read, project

    send_icon(project)
  end

  private

  def send_icon(record)
    return head :not_found unless record.image.attached?

    blob = record.image.blob
    data = blob.download
    expires_in 1.year
    send_data data, type: blob.content_type, disposition: 'inline'
  rescue ActiveStorage::FileNotFoundError
    head :not_found
  end
end
