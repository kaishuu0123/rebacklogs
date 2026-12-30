import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { isAxiosError } from 'axios';
import { ChevronsUpDown } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { Button } from '~/components/ui/button';
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '~/components/ui/command';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '~/components/ui/popover';
import api from '~/lib/api';

const ROLES = ['project_admin', 'project_member', 'project_viewer'] as const;
type Role = (typeof ROLES)[number];

interface Group {
  id: number;
  name: string;
  image: string | null;
  personal: boolean;
  member_count: number;
  admins: string[];
  members?: string[];
}

interface Member extends Group {
  role: Role;
  is_me: boolean;
}

const selectClass =
  'h-9 rounded-md border border-input bg-background px-2 text-sm';

export default function Members({ projectId }: { projectId: string }) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState<Group | null>(null);
  const [role, setRole] = useState<Role>('project_member');

  const { data: members = [] } = useQuery({
    queryKey: ['projectGroups', projectId],
    queryFn: () =>
      api.get<Member[]>(`/projects/${projectId}/groups`).then((r) => r.data),
  });

  const { data: found = [] } = useQuery({
    queryKey: ['groupsByName', search],
    queryFn: () =>
      api
        .get<Group[]>('/groups_by_name', { params: { name: search } })
        .then((r) => r.data),
  });
  const candidates = found.filter((g) => !members.some((m) => m.id === g.id));

  const refresh = () =>
    queryClient.invalidateQueries({ queryKey: ['projectGroups', projectId] });
  // 断られた理由(最後の管理者など)があれば、そのまま出す
  const failed = (fallback: string) => (error: unknown) => {
    const reason = isAxiosError(error) ? error.response?.data?.error : null;
    toast.error(reason || t(fallback));
  };
  // 自分の役割を下げた、外したときは、この画面を見られなくなることがある
  const changed = (member: Member) => () => {
    if (member.is_me) window.location.reload();
    else refresh();
  };

  const add = useMutation({
    mutationFn: (group: Group) =>
      api.post(`/projects/${projectId}/add_group`, {
        group_id: group.id,
        role,
      }),
    onSuccess: () => {
      refresh();
      setSelected(null);
      setSearch('');
    },
    onError: failed('message.failedToAddMember'),
  });

  const update = useMutation({
    mutationFn: ({ member, next }: { member: Member; next: Role }) =>
      api.patch(`/projects/${projectId}/update_group/${member.id}`, {
        role: next,
      }),
    onSuccess: (_, { member }) => changed(member)(),
    onError: failed('message.failedToUpdate'),
  });

  const remove = useMutation({
    mutationFn: (member: Member) =>
      api.delete(`/projects/${projectId}/delete_group/${member.id}`),
    onSuccess: (_, member) => changed(member)(),
    onError: failed('message.failedToRemoveMember'),
  });

  const admins = members.filter((m) => m.role === 'project_admin');
  // 最後のプロジェクト管理者は、役割を下げることも外すこともできない
  const isLastAdmin = (member: Member) =>
    admins.length === 1 && admins[0].id === member.id;

  const summary = (group: Group) =>
    group.personal
      ? null
      : t('members.summary', {
          count: group.member_count,
          admins: group.admins.join(', '),
        });

  return (
    <div className="max-w-[52rem] space-y-4 text-sm">
      <form
        className="space-y-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (selected) add.mutate(selected);
        }}
      >
        <p className="font-medium">{t('members.who')}</p>
        <div className="flex flex-wrap gap-2">
          <Popover open={open} onOpenChange={setOpen}>
            <PopoverTrigger asChild>
              <Button
                variant="outline"
                role="combobox"
                aria-expanded={open}
                className="min-w-64 flex-1 justify-between font-normal"
              >
                <span className="truncate">
                  {selected ? selected.name : t('members.placeholder')}
                </span>
                <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-96 p-0" align="start">
              {/* 絞り込みはサーバーがする */}
              <Command shouldFilter={false}>
                <CommandInput
                  placeholder={t('members.placeholder')}
                  value={search}
                  onValueChange={setSearch}
                />
                <CommandList>
                  <CommandEmpty>{t('message.noGroupsFound')}</CommandEmpty>
                  <CommandGroup>
                    {candidates.map((group) => (
                      <CommandItem
                        key={group.id}
                        value={String(group.id)}
                        onSelect={() => {
                          setSelected(group);
                          setOpen(false);
                        }}
                      >
                        <span className="truncate">{group.name}</span>
                        <span className="ml-auto shrink-0 text-xs text-muted-foreground">
                          {summary(group) ?? t('members.personal')}
                        </span>
                      </CommandItem>
                    ))}
                  </CommandGroup>
                </CommandList>
              </Command>
            </PopoverContent>
          </Popover>
          <select
            aria-label={t('members.role')}
            className={`${selectClass} h-10`}
            value={role}
            onChange={(e) => setRole(e.target.value as Role)}
          >
            {ROLES.map((r) => (
              <option key={r} value={r}>
                {t(`role.${r}`)}
              </option>
            ))}
          </select>
          <Button type="submit" disabled={!selected || add.isPending}>
            {t('members.add')}
          </Button>
        </div>
        <p className="flex flex-wrap gap-x-3 text-muted-foreground">
          {t('members.noGroupYet')}
          <a href="/groups" className="text-foreground underline">
            {t('members.manageGroups')}
          </a>
        </p>
      </form>

      <div className="overflow-x-auto rounded-md border bg-card shadow-card">
        <table className="table-stack w-full">
          <thead className="border-b bg-muted/50 text-left text-muted-foreground">
            <tr>
              <th className="px-3 py-2 font-medium">{t('members.name')}</th>
              <th className="px-3 py-2 font-medium">{t('members.kind')}</th>
              <th className="px-3 py-2 font-medium">{t('members.role')}</th>
              <th />
            </tr>
          </thead>
          <tbody className="divide-y">
            {members.map((member) => (
              <tr key={member.id}>
                <td className="px-3 py-2">
                  <div className="flex items-center gap-2">
                    {member.image && (
                      <img
                        src={member.image}
                        width={28}
                        height={28}
                        className="shrink-0 rounded"
                        alt=""
                      />
                    )}
                    <div className="min-w-0">
                      <p>
                        {member.name}
                        {member.is_me && (
                          <span className="ml-1.5 text-xs text-muted-foreground">
                            {t('members.you')}
                          </span>
                        )}
                      </p>
                      {!member.personal && (
                        <p className="text-xs text-muted-foreground">
                          {summary(member)}
                          <br />
                          {member.members?.join(', ')}
                        </p>
                      )}
                    </div>
                  </div>
                </td>
                <td className="whitespace-nowrap px-3 py-2">
                  <span
                    className={`rounded-full border px-2 py-0.5 text-xs ${member.personal ? 'border-dashed' : ''}`}
                  >
                    {member.personal
                      ? t('members.personal')
                      : t('members.group')}
                  </span>
                </td>
                <td className="px-3 py-2">
                  <select
                    aria-label={`${member.name}: ${t('members.role')}`}
                    className={`${selectClass} disabled:opacity-50`}
                    disabled={isLastAdmin(member)}
                    value={member.role}
                    onChange={(e) =>
                      update.mutate({ member, next: e.target.value as Role })
                    }
                  >
                    {ROLES.map((r) => (
                      <option key={r} value={r}>
                        {t(`role.${r}`)}
                      </option>
                    ))}
                  </select>
                </td>
                <td className="px-3 py-2 text-right">
                  <button
                    type="button"
                    aria-label={t('members.removeName', { name: member.name })}
                    onClick={() => {
                      if (confirm(t('message.areYouSure')))
                        remove.mutate(member);
                    }}
                    disabled={isLastAdmin(member)}
                    className="h-8 cursor-pointer whitespace-nowrap rounded-md border border-input px-3 hover:bg-accent disabled:cursor-default disabled:opacity-50"
                  >
                    {t('members.remove')}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="rounded-md bg-muted px-3 py-2.5 text-xs text-muted-foreground">
        <p>{t('members.note')}</p>
        <p>{t('members.limits')}</p>
      </div>
    </div>
  );
}
