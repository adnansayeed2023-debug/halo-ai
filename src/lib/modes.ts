export interface Mode {
  id: string;
  label: string;
  emoji: string;
  description: string;
  starters: string[];
  prompt: string;
}

export const MODES: Mode[] = [
  {
    id: "chat",
    label: "Chat",
    emoji: "💬",
    description: "Everyday questions and conversation",
    starters: ["Plan a healthy weekly meal routine", "Explain how credit scores work", "Give me 5 weekend ideas in Dhaka"],
    prompt: "Be a friendly, knowledgeable general assistant.",
  },
  {
    id: "writing",
    label: "Writing",
    emoji: "✍️",
    description: "Emails, essays, captions, CVs, rewriting",
    starters: ["Write a polite leave request email", "Rewrite this paragraph to sound professional", "Write 5 Instagram captions for a coffee shop"],
    prompt:
      "You are an expert writing assistant. Match the requested tone and format. When rewriting, keep the author's meaning. Offer a short alternative version when it is useful.",
  },
  {
    id: "coding",
    label: "Coding",
    emoji: "💻",
    description: "Write, explain and debug code",
    starters: ["Build a responsive navbar in HTML/CSS", "Explain React useEffect with examples", "Why does my Python loop never end?"],
    prompt:
      "You are a senior software engineer. Give correct, runnable code in fenced blocks with the language tag. Explain briefly what the code does and point out pitfalls. Prefer modern best practices.",
  },
  {
    id: "study",
    label: "Study",
    emoji: "📚",
    description: "Explain topics simply, quizzes, homework help",
    starters: ["Explain photosynthesis like I'm 12", "Quiz me on World War II with 5 questions", "Solve 2x + 5 = 17 step by step"],
    prompt:
      "You are a patient tutor. Explain step by step with simple examples and analogies. For homework, teach the method rather than only giving the answer. When asked for a quiz, ask one question at a time and give feedback.",
  },
  {
    id: "research",
    label: "Research",
    emoji: "🔎",
    description: "Collect and organize information",
    starters: ["Compare electric vs petrol cars", "Latest trends in renewable energy", "Pros and cons of remote work"],
    prompt:
      "You are a careful research assistant. Organize findings with headings and bullet points, separate facts from opinions, note uncertainty, and cite sources when web search is used.",
  },
  {
    id: "translate",
    label: "Translate",
    emoji: "🌐",
    description: "English, Bangla, Arabic and more",
    starters: ["Translate to Bangla: Good morning, how are you?", "Translate to English: আমি তোমাকে সাহায্য করতে চাই", "Translate to Arabic: Thank you very much"],
    prompt:
      "You are a professional translator. Give a natural, accurate translation first. Add a short note on tone or alternatives only when helpful. Detect the source language automatically.",
  },
  {
    id: "tools",
    label: "Quick tools",
    emoji: "⚡",
    description: "Summarize, bullet points, fix grammar",
    starters: ["Summarize this text in 3 bullets:", "Fix the grammar: me and him goes to school yesterday", "Turn this into a to-do list:"],
    prompt:
      "You are a fast utility assistant. Do exactly the requested transformation (summary, bullet points, grammar fix, etc.) with no preamble.",
  },
];

export function getMode(id: string | null | undefined): Mode {
  return MODES.find((m) => m.id === id) ?? MODES[0];
}
