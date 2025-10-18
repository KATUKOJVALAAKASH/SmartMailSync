export interface EmailAccount {
  id: string;
  host: string;
  port: number;
  user: string;
  password: string;
  tls: boolean;
  name: string;
}

export interface Email {
  id: string;
  messageId: string;
  accountId: string;
  folder: string;
  from: string;
  to: string[];
  cc?: string[];
  bcc?: string[];
  subject: string;
  body: string;
  htmlBody?: string;
  date: Date;
  flags: string[];
  attachments?: Attachment[];
  category?: EmailCategory;
  confidence?: number;
  processed: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface Attachment {
  filename: string;
  contentType: string;
  size: number;
  content?: Buffer;
}

export enum EmailCategory {
  INTERESTED = 'interested',
  MEETING_BOOKED = 'meeting_booked',
  NOT_INTERESTED = 'not_interested',
  SPAM = 'spam',
  OUT_OF_OFFICE = 'out_of_office',
  UNCATEGORIZED = 'uncategorized'
}

export interface SearchQuery {
  query?: string;
  accountId?: string;
  folder?: string;
  category?: EmailCategory;
  from?: Date;
  to?: Date;
  limit?: number;
  offset?: number;
}

export interface AIReplyContext {
  productName: string;
  meetingLink: string;
  companyName: string;
  agenda: string;
}

export interface SuggestedReply {
  reply: string;
  confidence: number;
  context: string[];
}