# SAML の要求に署名する鍵と証明書。Re:Backlogs が作る
class AddSpCertificateToAuthConnections < ActiveRecord::Migration[8.0]
  def change
    add_column :auth_connections, :sp_certificate, :text
    # 暗号化して持つ
    add_column :auth_connections, :sp_private_key, :text
  end
end
