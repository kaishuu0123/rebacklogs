import type { Story, Task } from '../types';

export type TicketType = 'stories' | 'tasks';

export interface Attachment {
  id: number;
  filename: string;
  byte_size: number;
  content_type: string;
  url: string;
}

export type Ticket = (Story | Task) & {
  attachments?: Attachment[];
  attachment_max_bytes: number;
};
