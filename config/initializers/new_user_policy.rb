require Rails.root.join('lib/new_user_policy').to_s

NewUserPolicy.check_environment!
