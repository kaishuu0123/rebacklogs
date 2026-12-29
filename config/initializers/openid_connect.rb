# IdP が応えないときに、画面を長く待たせない
OpenIDConnect.http_config do |faraday|
  faraday.options.timeout = 10
  faraday.options.open_timeout = 5
end

OmniAuth.config.add_camelization 'oidc', 'OIDC'
