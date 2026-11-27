import ChatApp from "@/components/chat/ChatApp";

export const metadata = { title: "Chat — Halo AI" };

export default async function ChatPage({ params }: { params: Promise<{ id?: string[] }> }) {
  const { id } = await params;
  const convId = id?.[0];
  const valid = convId && /^[0-9a-f-]{36}$/i.test(convId) ? convId : null;
  return <ChatApp initialId={valid} />;
}
