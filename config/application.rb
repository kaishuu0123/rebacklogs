require_relative 'boot'

require 'rails/all'

# Require the gems listed in Gemfile, including any gems
# you've limited to :test, :development, or :production.
Bundler.require(*Rails.groups)

module ReBacklogs
  class Application < Rails::Application
    # Initialize configuration defaults for originally generated Rails version.
    config.load_defaults 8.0

    config.autoload_lib(ignore: %w(assets tasks))

    # Settings in config/environments/* take precedence over those specified here.
    # Application configuration can go into files in config/initializers
    # -- all .rb files in that directory are automatically loaded after loading
    # the framework and any gems in your application.
    config.i18n.available_locales = %i[ja en]
    config.i18n.enforce_available_locales = true
    config.i18n.default_locale = :en

    config.active_record.use_yaml_unsafe_load = true

    # 添付ファイルは、権限を確かめる自分のコントローラーから返す。
    # 既定のルートは、URL を知っていればだれでも読めて、ログインせずに置ける
    config.active_storage.draw_routes = false
  end
end
