/** The AI notice is sent once per person, and agent logs are deleted after 90 days. */
const assert = require('node:assert/strict');
const { loadTs } = require('./helpers/load-ts');

const { addAiNoticeOnce } = loadTs('lib/whatsapp-agent/agent/ai-notice.ts', {});
const { purgeOldAgentTurns } = loadTs('lib/whatsapp-agent/agent-log.ts', {
  '@/lib/supabase/service': { createServiceSupabaseClient: () => { throw new Error('not used'); } },
});

function loadOrchestrator(agentTurn, saved, logged) {
  const { mergePayload } = loadTs('lib/whatsapp-agent/state-machine.ts', {});
  const empty = {};
  return loadTs('lib/whatsapp-agent/agent/orchestrator.ts', {
    '@/lib/supabase/service': empty,
    '@/lib/ai/client': { isAiConfigured: () => true },
    '@/lib/field-registration/service': empty,
    '@/lib/whatsapp-agent/job-search': empty,
    '@/lib/whatsapp-agent/leads': {
      updateLeadState: async (_id, _state, _role, payload) => saved.push(payload),
      setLeadLanguage: async () => {},
    },
    '@/lib/jobs/report-job': empty,
    '@/lib/whatsapp-media': empty,
    '@/lib/ai/transcribe': empty,
    '@/lib/profile/store-resume': empty,
    '@/lib/whatsapp-db': empty,
    '@/lib/whatsapp-agent/recruiter-posting': empty,
    '@/lib/admin-alerts': empty,
    '@/lib/whatsapp-agent/limits': { getWaLimitContext: async () => ({ subscribed: false }) },
    '@/lib/whatsapp-agent/language': { detectLanguage: () => ({ language: null }) },
    '@/lib/whatsapp-agent/parser': empty,
    '@/lib/whatsapp-agent/job-forward': empty,
    '@/lib/whatsapp-agent/state-machine': { mergePayload },
    '@/lib/whatsapp-agent/agent-log': { logAgentTurn: async (turn) => logged.push(turn) },
    './search': empty,
    './history': { loadConversationHistory: async () => [] },
    './run-turn': { runAgentTurn: async () => agentTurn },
  });
}

async function main() {
  const first = addAiNoticeOnce('Hello', { proposedApply: 'JL-1' }, 'en', false);
  assert.match(first.reply, /^Hello\n\n.*AI assistant.*joblinca\.com\/privacy$/);
  assert.deepEqual(first.memory, { proposedApply: 'JL-1', aiNoticeShown: true });
  assert.match(addAiNoticeOnce('Bonjour', {}, 'fr', false).reply, /assistant IA/);
  assert.equal(addAiNoticeOnce('Hello', {}, 'en', true).reply, 'Hello');

  // Through a real live turn: shown on the first reply, remembered for the next.
  const turn = { ok: true, reply: 'Hi', memory: {}, nextState: 'agent', toolCalls: [], model: 'm', promptTokens: 1, completionTokens: 1 };
  const saved = [];
  const logged = [];
  const { runAgentForLead } = loadOrchestrator(turn, saved, logged);
  const run = (state_payload, route) =>
    runAgentForLead({
      lead: { id: 'l', phone_e164: '+237670000001', language: 'en', linked_user_id: null, state_payload },
      inboundText: 'hi', waMessageId: 'w', inboundAtIso: new Date().toISOString(), route, displayName: null, role: null, deps: {},
    });
  const one = await run({}, 'live');
  assert.match(one.reply, /AI assistant/);
  assert.equal(logged[0].replyText, one.reply, 'the log keeps what was really sent');
  assert.equal((await run(saved[0], 'live')).reply, 'Hi');
  assert.equal((await run({}, 'shadow')).reply, 'Hi');
  assert.equal(saved.length, 2, 'shadow saves nothing');

  // Retention.
  const calls = [];
  const db = (result) => ({
    from: (table) => ({ delete: (options) => ({ lt: async (column, value) => (calls.push({ table, options, column, value }), result) }) }),
  });
  const now = new Date('2027-04-01T00:00:00.000Z');
  assert.equal(await purgeOldAgentTurns(db({ count: 3, error: null }), now), 3);
  assert.deepEqual(calls[0], { table: 'wa_agent_turns', options: { count: 'exact' }, column: 'created_at', value: '2027-01-01T00:00:00.000Z' });
  assert.equal(await purgeOldAgentTurns(db({ count: null, error: { message: 'no table' } }), now), null);

  console.log('ok - AI notice shown once; agent logs deleted after 90 days');
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
