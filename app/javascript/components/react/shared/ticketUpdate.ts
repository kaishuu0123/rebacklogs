import { isAxiosError } from 'axios';
import api from '~/lib/api';
import type { HistoryChange } from './types';

export interface Conflict {
  ticket_number: string;
  // 開いたあとに変わった項目。履歴から引けなければ null
  changes: HistoryChange[] | null;
  current: {
    generation_number: number;
    title: string;
    body: string | null;
  };
  changed_by: string | null;
  changed_at: string | null;
}

export class ConflictError extends Error {
  constructor(readonly conflict: Conflict) {
    super('conflict');
  }
}

// 自分の保存で進んだバージョン。「ticketId:バージョン」→ 次のバージョン
const ownSaves = new Map<string, number>();
// 同じチケットへの保存は順に送る
const queues = new Map<number, Promise<unknown>>();

// 画面が持つバージョンが古くても、間にあるのが自分の保存だけなら、新しいバージョンにする
export function latestGeneration(ticketId: number, generation: number) {
  let latest = generation;
  for (;;) {
    const next = ownSaves.get(`${ticketId}:${latest}`);
    if (next === undefined) return latest;
    latest = next;
  }
}

// バージョンを付けてチケットを更新する。ほかの人が先に変えていれば ConflictError
export function patchTicket<T extends { generation_number: number }>(
  projectId: string,
  ticketType: 'stories' | 'tasks',
  ticketId: number,
  data: object,
  generation: number,
): Promise<T> {
  const send = async () => {
    const sent = latestGeneration(ticketId, generation);
    try {
      const response = await api.patch<T>(
        `/projects/${projectId}/${ticketType}/${ticketId}`,
        { ...data, generation_number: sent },
      );
      const saved = response.data.generation_number;
      if (saved !== sent) ownSaves.set(`${ticketId}:${sent}`, saved);
      return response.data;
    } catch (error) {
      if (isAxiosError(error) && error.response?.status === 409) {
        throw new ConflictError(error.response.data as Conflict);
      }
      throw error;
    }
  };
  const result = (queues.get(ticketId) ?? Promise.resolve())
    .catch(() => {})
    .then(send);
  queues.set(ticketId, result);
  return result;
}
