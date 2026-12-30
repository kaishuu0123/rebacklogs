module AccessTokensHelper
  def access_token_projects(access_token, titles)
    return t('access_tokens.all_projects') if access_token.all_projects?

    access_token.project_ids.filter_map { |id| titles[id] }.join(', ').presence || '—'
  end

  # 期限が近いものと切れたものは、目立たせる
  def access_token_expiry(access_token)
    expires_at = access_token.expires_at
    return t('access_tokens.never') unless expires_at
    return tag.span(t('access_tokens.expired'), class: 'text-destructive') if access_token.expired?

    days = (expires_at.to_date - Date.current).to_i
    return expires_at.to_date.iso8601 if days > 7

    tag.span(t('access_tokens.days_left', count: days), class: 'text-amber-700 dark:text-amber-400')
  end

  def access_token_last_used(access_token)
    return t('access_tokens.never_used') unless access_token.last_used_at

    t('access_tokens.ago', time: time_ago_in_words(access_token.last_used_at))
  end

  def ability_tags(abilities)
    safe_join(abilities.map { |ability| tag.code(ability, class: 'whitespace-nowrap rounded bg-muted px-1.5 py-0.5 text-xs') }, ' ')
  end
end
