module ApplicationHelper
  # 画面の左上とタブに出す名前。一般設定の「サイト名」で変えられる
  def app_name
    Setting.site_title.presence || 'Re:Backlogs'
  end

  # 種類や役割の丸いラベル。個人グループは点線にする
  def pill(text, dashed: false)
    tag.span(text, class: "inline-block whitespace-nowrap rounded-full border px-2 py-0.5 text-xs #{'border-dashed' if dashed}")
  end

  def nav_link(*args, &block)
    name = block_given? ? capture(&block) : args.shift
    options = args.shift || {}
    html_options = args.shift || {}

    active_class = html_options[:active] || "active"
    html_options[:class] = "#{html_options[:class]} nav-item"
    html_options[:class] = "#{html_options[:class]} #{active_class}" if current_page?(options)

    content_tag(:li, html_options) do
      link_to(name, options, { class: 'nav-link' })
    end
  end

  def changes_from_version_helper(version, project_id)
    return [] if version.object_changes.blank?

    changes = YAML.unsafe_load(version.object_changes)
    # 並び順は、並べ替えるたびに変わる内部の数値なので出さない
    changes['is_done'] = changes['is_done'].map { |value| value == true } if changes['is_done']
    changes.except('updated_at', 'generation_number', 'sort_order')
           .reject { |_, (before, after)| before == after }
           .flat_map { |key, (before, after)| describe_changes(key, before, after, project_id) }
  end

  # カスタムフィールドは、項目ごとの変更に分ける。消した項目のぶんは出さない
  def describe_changes(key, before, after, project_id)
    return [describe_change(key, before, after, project_id)] unless key == 'custom_values'

    before = Ticket.custom_values_from_history(before)
    after = Ticket.custom_values_from_history(after)
    changed = (before.keys | after.keys).reject { |id| before[id] == after[id] }
    CustomField.where(id: changed).order(:sort_order, :id).map do |field|
      # custom: 項目名は利用者が付けたものなので、画面で翻訳しない
      { attribute: field.title, custom: true, before: before[field.id.to_s], after: after[field.id.to_s] }
    end
  end

  # ID で持つ項目は、名前にして返す
  def describe_change(key, before, after, project_id)
    model, attribute, label = {
      'assignee_id' => [User, 'assignee', :username],
      'sprint_id' => [Sprint, 'sprint', :title],
      'ticket_id' => [Story, 'ticket_id', :ticket_number_with_ticket_prefix],
      'project_ticket_category_id' => [ProjectTicketCategory, 'category', :title],
      'project_ticket_status_id' => [ProjectTicketStatus, 'status', :title]
    }[key]
    return { attribute: key, before: before, after: after } unless model

    # 履歴に残った ID が別のプロジェクトのものでも、名前は出さない
    records = model == User ? User.all : model.where(project_id: project_id)
    {
      attribute: attribute,
      before: records.find_by(id: before)&.public_send(label),
      after: records.find_by(id: after)&.public_send(label)
    }
  end
end
