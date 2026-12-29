require 'omniauth-saml'

# omniauth-saml は、応答がこちらの出した要求への返事かを確かめないので、足す。
# 確かめないと、盗んだ応答の使い回しや、頼んでいない応答でのログインが通る。
# そのため、IdP のポータルから直接入る方式(IdP 起点)は受け付けない
class OmniauthSaml < OmniAuth::Strategies::SAML
  # 要求を出したブラウザを覚える。IdP からの戻りは他サイトからの POST なので、セッションは届かない
  COOKIE = 'rebacklogs_saml_request'.freeze

  option :name, 'saml'

  def request_phase
    authn_request = OneLogin::RubySaml::Authrequest.new

    with_settings do |settings|
      url = authn_request.create(settings, additional_params_for_authn_request)
      SamlMessage.issue_request(authn_request.uuid)

      status, headers, body = redirect(url)
      # SameSite=None は https でしか使えない
      if request.ssl?
        Rack::Utils.set_cookie_header!(headers, COOKIE, value: authn_request.uuid, path: "#{script_name}#{request_path}",
                                                        httponly: true, secure: true, same_site: :none, max_age: 600)
      end
      [status, headers, body]
    end
  end

  private

  def handle_response(raw_response, opts, settings)
    super(raw_response, opts, settings) do
      accept!(@response_object)
      yield
    end
  end

  def accept!(response)
    request_id = response.in_response_to
    reject!('not a response to our request') if request_id.blank?
    reject!('sent to another browser') if request.ssl? && request.cookies[COOKIE] != request_id
    # 名前が毎回変わる形式だと、ログインのたびに別の人になる
    reject!('transient NameID') if response.name_id_format.to_s.end_with?(':transient')
    reject!('unknown or used request') unless SamlMessage.consume_request(request_id)
    reject!('assertion used twice') unless SamlMessage.remember_assertion(response.assertion_id, response.not_on_or_after)
  end

  def reject!(reason)
    raise OmniAuth::Strategies::SAML::ValidationError, reason
  end
end
