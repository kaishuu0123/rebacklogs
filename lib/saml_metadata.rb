# IdP のメタデータを読んで、設定に使う値を取り出す
module SamlMetadata
  class Unreadable < StandardError; end

  MAX_BYTES = 1.megabyte

  def self.load(url)
    uri = URI.parse(url)
    raise Unreadable, 'https only' unless uri.is_a?(URI::HTTPS) && uri.host.present?

    parse(fetch(url))
  rescue URI::InvalidURIError, Faraday::Error => e
    raise Unreadable, e.message
  end

  def self.fetch(url)
    response = Faraday.new(request: { timeout: 10, open_timeout: 5 }).get(url)
    raise Unreadable, "HTTP #{response.status}" unless response.success?
    raise Unreadable, 'too large' if response.body.bytesize > MAX_BYTES

    response.body
  end

  def self.parse(xml)
    values = OneLogin::RubySaml::IdpMetadataParser.new.parse_to_hash(
      xml, sso_binding: ['urn:oasis:names:tc:SAML:2.0:bindings:HTTP-Redirect']
    )
    # 鍵の切り替え中は、証明書が 2 つ載る
    certificates = values.dig(:idp_cert_multi, :signing) || Array(values[:idp_cert])
    result = {
      idp_sso_url: values[:idp_sso_service_url],
      idp_cert: certificates.map { |body| OneLogin::RubySaml::Utils.format_cert(body) }.join("\n"),
      idp_entity_id: values[:idp_entity_id]
    }
    raise Unreadable, 'no sign-in URL or certificate' if result[:idp_sso_url].blank? || result[:idp_cert].blank?

    result
  rescue REXML::ParseException, ArgumentError => e
    raise Unreadable, e.message.lines.first.to_s.strip
  end
end
