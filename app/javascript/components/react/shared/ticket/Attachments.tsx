import { useQueryClient } from '@tanstack/react-query';
import { Paperclip, X } from 'lucide-react';
import { type DragEvent, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import api from '~/lib/api';
import type { Attachment, TicketType } from './types';
import { formatBytes, useUpload } from './useUpload';

interface Uploading {
  key: number;
  name: string;
  percent: number;
}

interface Props {
  projectId: string;
  ticketType: TicketType;
  ticketId: number;
  attachments: Attachment[];
  maxBytes: number;
  canWrite: boolean;
}

const hasFiles = (e: DragEvent) => e.dataTransfer.types.includes('Files');

export default function Attachments({
  projectId,
  ticketType,
  ticketId,
  attachments,
  maxBytes,
  canWrite,
}: Props) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const input = useRef<HTMLInputElement>(null);
  const nextKey = useRef(0);
  const [uploading, setUploading] = useState<Uploading[]>([]);
  const [over, setOver] = useState(false);
  const send = useUpload(projectId, ticketType, ticketId, maxBytes);

  if (!canWrite && attachments.length === 0) return null;

  const base = `/projects/${projectId}/${ticketType}/${ticketId}/attachments`;
  const reload = () =>
    queryClient.invalidateQueries({
      queryKey: [ticketType, ticketId, projectId],
    });

  const upload = async (file: File) => {
    const key = nextKey.current++;
    setUploading((list) => [...list, { key, name: file.name, percent: 0 }]);
    await send(file, (percent) =>
      setUploading((list) =>
        list.map((u) => (u.key === key ? { ...u, percent } : u)),
      ),
    );
    setUploading((list) => list.filter((u) => u.key !== key));
  };

  // 1 つずつ送る
  const uploadAll = async (files: FileList | null) => {
    for (const file of Array.from(files ?? [])) await upload(file);
  };

  const remove = async (attachment: Attachment) => {
    if (
      !confirm(t('attachment.confirmDelete', { name: attachment.filename }))
    ) {
      return;
    }
    try {
      await api.delete(`${base}/${attachment.id}`);
      await reload();
    } catch {
      toast.error(t('message.failedToDelete'));
    }
  };

  return (
    <section
      aria-label={t('attachment.title')}
      className={`space-y-1 rounded-md ${over ? 'outline-2 outline-dashed outline-ring outline-offset-4' : ''}`}
      onDragOver={(e) => {
        if (!canWrite || !hasFiles(e)) return;
        e.preventDefault();
        setOver(true);
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node)) setOver(false);
      }}
      onDrop={(e) => {
        if (!canWrite || !hasFiles(e)) return;
        e.preventDefault();
        setOver(false);
        uploadAll(e.dataTransfer.files);
      }}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="font-medium text-muted-foreground">
          {attachments.length > 0
            ? t('attachment.titleWithCount', { total: attachments.length })
            : t('attachment.title')}
        </span>
        {canWrite && (
          <button
            type="button"
            onClick={() => input.current?.click()}
            className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-md border border-input px-3 font-medium hover:bg-accent max-md:h-11"
          >
            <Paperclip size={14} /> {t('attachment.choose')}
          </button>
        )}
        <input
          ref={input}
          type="file"
          multiple
          hidden
          onChange={(e) => {
            uploadAll(e.target.files);
            e.target.value = '';
          }}
        />
      </div>

      {(attachments.length > 0 || uploading.length > 0) && (
        <ul className="divide-y overflow-hidden rounded-md border">
          {attachments.map((attachment) => (
            <li
              key={attachment.id}
              className="flex min-h-10 items-center gap-2 px-2.5 max-md:min-h-12"
            >
              <Paperclip
                size={14}
                className="shrink-0 text-muted-foreground"
                aria-hidden="true"
              />
              <a
                href={attachment.url}
                target="_blank"
                rel="noopener noreferrer"
                className="min-w-0 flex-1 break-all underline-offset-4 hover:underline"
              >
                {attachment.filename}
              </a>
              <span className="shrink-0 text-xs text-muted-foreground">
                {formatBytes(attachment.byte_size)}
              </span>
              {canWrite && (
                <button
                  type="button"
                  onClick={() => remove(attachment)}
                  aria-label={t('attachment.delete', {
                    name: attachment.filename,
                  })}
                  title={t('action.delete')}
                  className="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-md text-muted-foreground hover:bg-accent hover:text-foreground max-md:h-11 max-md:w-11"
                >
                  <X size={14} />
                </button>
              )}
            </li>
          ))}
          {uploading.map((u) => (
            <li
              key={u.key}
              className="flex min-h-10 items-center gap-2 px-2.5 max-md:min-h-12"
            >
              <Paperclip
                size={14}
                className="shrink-0 text-muted-foreground"
                aria-hidden="true"
              />
              <span className="min-w-0 flex-1 break-all">{u.name}</span>
              <progress
                max={100}
                value={u.percent}
                aria-label={u.name}
                className="block h-1.5 w-[90px] shrink-0 appearance-none overflow-hidden rounded-full [&::-moz-progress-bar]:bg-primary [&::-webkit-progress-bar]:bg-muted [&::-webkit-progress-value]:bg-primary"
              />
              <span className="w-9 shrink-0 text-right text-xs text-muted-foreground">
                {u.percent}%
              </span>
            </li>
          ))}
        </ul>
      )}

      {canWrite && (
        <p className="text-xs text-muted-foreground">
          {t('attachment.limit', { size: formatBytes(maxBytes) })}
        </p>
      )}
    </section>
  );
}
