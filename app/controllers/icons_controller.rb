# ユーザーとプロジェクトのアイコン。画面に埋め込まず、URL で返す。
# URL にはバージョン(blob の id)が付くので、長くキャッシュしてよい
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
    # 前からある画像以外のファイルは、返さない
    return send_generated(record) unless IconImage::TYPES.include?(blob.content_type)

    data = blob.download
    expires_in 1.year
    send_data data, type: blob.content_type, disposition: 'inline'
  rescue ActiveStorage::FileNotFoundError
    send_generated(record)
  end

  # ファイルが返せないときは、生成した絵を返す。
  # ファイルが戻ったら元の画像が出るように、キャッシュはさせない
  def send_generated(record)
    header, data = record.generated_image_url.split(',', 2)
    send_data Base64.strict_decode64(data), type: header[/\Adata:([^;]+)/, 1], disposition: 'inline'
  end
end
