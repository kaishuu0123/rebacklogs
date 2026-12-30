import { useQueryClient } from '@tanstack/react-query';
import { isAxiosError } from 'axios';
import { Paperclip, X } from 'lucide-react';
import { type DragEvent, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import api from '~/lib/api';
import type { Attachment, TicketType } from './types';

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${Number((bytes / 1024 / 1024).toFixed(1))} MB`;
}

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

  if (!canWrite && attachments.length === 0) return null;

  const base = `/projects/${projectId}/${ticketType}/${ticketId}/attachments`;
  const reload = () =>
    queryClient.invalidateQueries({
      queryKey: [ticketType, ticketId, projectId],
    });

  const upload = async (file: File) => {
    if (file.size > maxBytes) {
      toast.error(
        t('attachment.tooLarge', {
          name: file.name,
          size: formatBytes(maxBytes),
        }),
      );
      return;
    }

    const key = nextKey.current++;
    setUploading((list) => [...list, { key, name: file.name, percent: 0 }]);
    const data = new FormData();
    data.append('file', file);
    try {
      await api.post(base, data, {
        onUploadProgress: (event) => {
          const percent = Math.round((event.progress ?? 0) * 100);
          setUploading((list) =>
            list.map((u) => (u.key === key ? { ...u, percent } : u)),
          );
        },
      });
      await reload();
    } catch (error) {
      const tooLarge = isAxiosError(error) && error.response?.status === 413;
      toast.error(
        tooLarge
          ? t('attachment.tooLarge', {
              name: file.name,
              size: formatBytes(maxBytes),
            })
          : t('attachment.failed', { name: file.name }),
      );
    } finally {
      setUploading((list) => list.filter((u) => u.key !== key));
    }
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
          {t('attachment.title')}
          {attachments.length > 0 && ` (${attachments.length})`}
        </span>
        {canWrite && (
          <button
            type="button"
            onClick={() => input.current?.click()}
            className="inline-flex h-7 cursor-pointer items-center gap-1 rounded-md px-2 hover:bg-accent max-md:h-11"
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
            <li key={u.key} className="space-y-1 px-2.5 py-2">
              <div className="flex gap-2">
                <span className="min-w-0 flex-1 break-all">{u.name}</span>
                <span className="text-xs text-muted-foreground">
                  {u.percent}%
                </span>
              </div>
              <progress
                max={100}
                value={u.percent}
                className="block h-1 w-full appearance-none overflow-hidden rounded-full [&::-moz-progress-bar]:bg-primary [&::-webkit-progress-bar]:bg-muted [&::-webkit-progress-value]:bg-primary"
              />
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
