import type { AgentStatePayload } from '@/lib/whatsapp-agent/state-machine';
import type { AgentLanguage } from './tools';

const NOTICE: Record<AgentLanguage, string> = {
  en: "ℹ️ I'm JobLinca's AI assistant and I can make mistakes. You can ask for a person at any time. Privacy: https://joblinca.com/privacy",
  fr: "ℹ️ Je suis l'assistant IA de JobLinca et je peux me tromper. Vous pouvez demander à parler à une personne à tout moment. Confidentialité : https://joblinca.com/privacy",
};

/** Tell each person once, with the agent's first reply, that they are talking to AI. */
export function addAiNoticeOnce(
  reply: string,
  memory: AgentStatePayload,
  language: AgentLanguage,
  alreadyShown: boolean
): { reply: string; memory: AgentStatePayload } {
  return {
    reply: alreadyShown ? reply : `${reply}\n\n${NOTICE[language]}`,
    memory: { ...memory, aiNoticeShown: true },
  };
}
