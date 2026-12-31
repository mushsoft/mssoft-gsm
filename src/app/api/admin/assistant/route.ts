import { NextResponse } from 'next/server';
import { requireAdminApi } from '@/lib/adminAuth';
import { getClientIp, rateLimit } from '@/lib/rateLimit';
import { AssistantNotConfiguredError, isAssistantConfigured, runAssistant, type ChatTurn } from '@/lib/assistant/run';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const MAX_TURNS = 24;
const MAX_CHARS = 4000;

function parseHistory(raw: unknown): ChatTurn[] | null {
  if (!Array.isArray(raw) || raw.length === 0) return null;
  const turns: ChatTurn[] = [];
  for (const item of raw.slice(-MAX_TURNS)) {
    if (!item || typeof item !== 'object') return null;
    const role = (item as { role?: unknown }).role;
    const text = (item as { text?: unknown }).text;
    if (role !== 'user' && role !== 'assistant') return null;
    if (typeof text !== 'string' || !text.trim()) return null;
    turns.push({ role, text: text.slice(0, MAX_CHARS) });
  }
  if (turns[turns.length - 1].role !== 'user') return null;
  return turns;
}

export async function GET() {
  if (!(await requireAdminApi())) {
    return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
  }
  return NextResponse.json({ success: true, configured: isAssistantConfigured() });
}

export async function POST(req: Request) {
  if (!(await requireAdminApi())) {
    return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
  }

  const { allowed, retryAfterSeconds } = await rateLimit(`admin-assistant:${getClientIp(req)}`, 20, 5 * 60 * 1000);
  if (!allowed) {
    return NextResponse.json(
      { success: false, error: `Too many questions. Try again in ${retryAfterSeconds}s.` },
      { status: 429, headers: { 'Retry-After': String(retryAfterSeconds) } }
    );
  }

  const body = await req.json().catch(() => null);
  const history = parseHistory((body as { messages?: unknown } | null)?.messages);
  if (!history) {
    return NextResponse.json({ success: false, error: 'Send a non-empty conversation ending with a question.' }, { status: 400 });
  }

  try {
    const reply = await runAssistant(history);
    return NextResponse.json({ success: true, reply: reply.text, toolsUsed: reply.toolsUsed });
  } catch (error) {
    if (error instanceof AssistantNotConfiguredError) {
      return NextResponse.json(
        { success: false, error: 'The assistant is not set up yet. Add an ANTHROPIC_API_KEY in the Vercel settings, then redeploy.', notConfigured: true },
        { status: 503 }
      );
    }
    console.error('Admin assistant failed', error);
    return NextResponse.json({ success: false, error: 'The assistant could not answer right now. Please try again.' }, { status: 500 });
  }
}
