import 'server-only';
import Anthropic from '@anthropic-ai/sdk';
import { ASSISTANT_TOOLS, runAssistantTool } from './tools';

// The admin assistant: a read-only helper that answers questions about the
// shop's own data (products, stock, orders, sales, wallets, feedback) by
// calling the database tools in tools.ts. It can look things up but never
// change anything.

export const ASSISTANT_MODEL = process.env.ASSISTANT_MODEL || 'claude-haiku-5-5';
const MAX_TOOL_ROUNDS = 8;

export function isAssistantConfigured(): boolean {
  return Boolean(process.env.ANTHROPIC_API_KEY);
}

export interface ChatTurn {
  role: 'user' | 'assistant';
  text: string;
}

function systemPrompt(): string {
  const today = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Africa/Kampala',
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(new Date());
  return [
    'You are the private admin assistant for MS Soft GSM, a phone, spare parts, repair tools and repair shop in Kampala, Uganda. You are speaking to the shop owner or staff inside the admin panel. Customers never see you.',
    `Today is ${today} (East Africa Time). All times in the data are stored in UTC; dates shown to you are already the calendar date in Kampala.`,
    'Answer questions about the shop using the tools provided. Always call a tool to get real figures; never guess a number, a price, a stock level or an order detail from memory. If a tool returns nothing, say so plainly.',
    'Product prices and order totals are in Ugandan shillings (UGX). A price of "Ask for price" means no price has been set yet. Wallet balances and software or unlock tool orders are in US dollars (USD). Keep the two currencies separate and never add them together.',
    'You can only read data. You cannot change prices, stock, orders or anything else. If asked to make a change, explain what you found and tell the owner where in the admin panel to do it themselves.',
    'Be concise and direct. Prefer short sentences, small tables or bullet lists. Give exact numbers. Do not use long dashes in your replies; use short hyphens or commas instead.',
    'If a question is outside the shop data (general phone advice, how to do a repair), answer briefly from general knowledge and say it is general advice, not from the shop records.',
  ].join('\n\n');
}

export interface AssistantReply {
  text: string;
  toolsUsed: string[];
}

export async function runAssistant(history: ChatTurn[]): Promise<AssistantReply> {
  if (!isAssistantConfigured()) {
    throw new AssistantNotConfiguredError();
  }
  const client = new Anthropic();

  const messages: Anthropic.MessageParam[] = history.map((t) => ({ role: t.role, content: t.text }));
  const toolsUsed: string[] = [];

  for (let round = 0; round < MAX_TOOL_ROUNDS; round++) {
    const response = await client.messages.create({
      model: ASSISTANT_MODEL,
      max_tokens: 4096,
      output_config: { effort: 'low' },
      system: systemPrompt(),
      tools: ASSISTANT_TOOLS,
      messages,
    });

    if (response.stop_reason === 'refusal') {
      return { text: 'Sorry, I could not answer that one. Please try rephrasing.', toolsUsed };
    }

    // Keep the full assistant turn (thinking + tool_use blocks included) so the
    // conversation stays valid when we continue after tool results.
    messages.push({ role: 'assistant', content: response.content });

    if (response.stop_reason === 'tool_use') {
      const toolResults: Anthropic.ToolResultBlockParam[] = [];
      for (const block of response.content) {
        if (block.type !== 'tool_use') continue;
        toolsUsed.push(block.name);
        const input = (block.input ?? {}) as Record<string, unknown>;
        try {
          const content = await runAssistantTool(block.name, input);
          toolResults.push({ type: 'tool_result', tool_use_id: block.id, content });
        } catch (error) {
          console.error('Assistant tool failed', { tool: block.name, error });
          toolResults.push({ type: 'tool_result', tool_use_id: block.id, content: 'The lookup failed. Tell the user you could not fetch that data.', is_error: true });
        }
      }
      messages.push({ role: 'user', content: toolResults });
      continue;
    }

    // end_turn or max_tokens: return whatever text the model produced.
    const text = response.content
      .filter((b): b is Anthropic.TextBlock => b.type === 'text')
      .map((b) => b.text)
      .join('\n')
      .trim();
    return { text: text || 'I did not have anything to add.', toolsUsed };
  }

  return { text: 'That took too many steps to work out. Please ask it in a simpler way.', toolsUsed };
}

export class AssistantNotConfiguredError extends Error {
  constructor() {
    super('The assistant is not configured (ANTHROPIC_API_KEY is not set).');
    this.name = 'AssistantNotConfiguredError';
  }
}
