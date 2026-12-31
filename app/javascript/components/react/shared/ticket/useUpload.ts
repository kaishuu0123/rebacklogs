import { useQueryClient } from '@tanstack/react-query';
import { isAxiosError } from 'axios';
import { useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import api from '~/lib/api';
import type { Upload } from '../editor/upload';
import type { Attachment, TicketType } from './types';

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${Number((bytes / 1024 / 1024).toFixed(1))} MB`;
}

// チケットの添付ファイルを 1 つ送る
export function useUpload(
  projectId: string,
  ticketType: TicketType,
  ticketId: number | null,
  maxBytes: number,
): Upload {
  const { t } = useTranslation();
  const queryClient = useQueryClient();

  return useCallback(
    async (file, onProgress) => {
      const tooLarge = () =>
        toast.error(
          t('attachment.tooLarge', {
            name: file.name,
            size: formatBytes(maxBytes),
          }),
        );
      if (file.size > maxBytes) {
        tooLarge();
        return null;
      }

      const data = new FormData();
      data.append('file', file);
      try {
        const response = await api.post<Attachment>(
          `/projects/${projectId}/${ticketType}/${ticketId}/attachments`,
          data,
          {
            onUploadProgress: (event) =>
              onProgress?.(Math.round((event.progress ?? 0) * 100)),
          },
        );
        await queryClient.invalidateQueries({
          queryKey: [ticketType, ticketId, projectId],
        });
        return response.data;
      } catch (error) {
        if (isAxiosError(error) && error.response?.status === 413) tooLarge();
        else if (
          isAxiosError(error) &&
          error.response?.data?.error === 'storage_full'
        )
          toast.error(t('attachment.storageFull'));
        else toast.error(t('attachment.failed', { name: file.name }));
        return null;
      }
    },
    [projectId, ticketType, ticketId, maxBytes, queryClient, t],
  );
}
