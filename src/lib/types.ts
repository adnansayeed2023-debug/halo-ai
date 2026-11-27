export type Role = "user" | "assistant";

export interface Attachment {
  path: string; // storage path: <userId>/<uuid>-<name>
  name: string;
  type: string; // mime type
  size: number;
}

export interface Message {
  id: string;
  conversation_id: string;
  role: Role;
  content: string;
  attachments: Attachment[];
  thinking?: string | null;
  model?: string | null;
  created_at: string;
}

export interface Conversation {
  id: string;
  title: string;
  mode: string;
  model: string | null;
  pinned: boolean;
  share_id?: string | null;
  updated_at: string;
}

export interface Profile {
  id: string;
  email: string | null;
  full_name: string;
  avatar_url: string | null;
  role: "user" | "admin";
  plan: "free" | "pro";
  custom_instructions: string;
  daily_limit: number | null;
  banned: boolean;
  created_at: string;
}

export interface AiModel {
  id: string;
  label: string;
  description: string;
  enabled: boolean;
  is_default: boolean;
  plan_required: "free" | "pro";
  sort_order: number;
}

/** Events streamed from /api/chat as newline-delimited JSON. */
export type StreamEvent =
  | { type: "meta"; conversationId: string; userMessageId: string; title?: string }
  | { type: "text"; text: string }
  | { type: "status"; text: string }
  | { type: "thinking"; text: string }
  | { type: "done"; messageId: string; title?: string }
  | { type: "error"; error: string };
