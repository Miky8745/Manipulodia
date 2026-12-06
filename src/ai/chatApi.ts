// Single client for the /api/chat backend, shared by the Instagram/WhatsApp personas (dm.ts)
// and the old man in the park (storySequence.ts).
import { apiFetch } from '../lib/apiFetch';

export interface ChatMessage { role: 'system' | 'user' | 'assistant'; content: string; }

// OpenAI-style function tool definition, forwarded as-is to the upstream API.
export interface ChatTool
{
    type: 'function';
    function: { name: string; description: string; parameters: Record<string, unknown> };
}

export interface ChatToolCall { name: string; arguments: string; }

export interface ChatResult { content: string; toolCalls: ChatToolCall[]; }

// Streams one full model reply (SSE collected into text + any tool calls). Throws on HTTP errors.
// `verifier: true` asks the server for its second (checking) model instead of the main one.
export async function requestChat (messages: ChatMessage[], tools?: ChatTool[], verifier = false): Promise<ChatResult>
{
    const response = await apiFetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messages, ...(tools ? { tools } : {}), ...(verifier ? { verifier: true } : {}) })
    });

    if (!response.ok || !response.body)
    {
        const raw = await response.text().catch(() => '');
        // An empty 500/502 means the dev proxy could not reach the API server (it is not running).
        let message = raw || (response.status >= 500
            ? `AI server neběží (chyba ${response.status}). Doplň API_KEY do .env a spusť „npm run dev:all“.`
            : `Chyba ${response.status}`);
        try { message = JSON.parse(raw).error || message; } catch { /* not JSON */ }
        throw new Error(message);
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    let content = '';
    // Tool call argument fragments arrive piecemeal, keyed by their index in the delta.
    const toolCallsByIndex = new Map<number, { name: string; arguments: string }>();

    while (true)
    {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() ?? '';

        for (const line of lines)
        {
            const trimmed = line.trim();
            if (!trimmed.startsWith('data:')) continue;
            const payload = trimmed.slice(5).trim();
            if (payload === '[DONE]') continue;
            try
            {
                const delta = JSON.parse(payload)?.choices?.[0]?.delta;
                content += delta?.content ?? '';
                for (const toolCall of delta?.tool_calls ?? [])
                {
                    const existing = toolCallsByIndex.get(toolCall.index) ?? { name: '', arguments: '' };
                    if (toolCall.function?.name) existing.name += toolCall.function.name;
                    if (toolCall.function?.arguments) existing.arguments += toolCall.function.arguments;
                    toolCallsByIndex.set(toolCall.index, existing);
                }
            }
            catch { /* ignore malformed SSE chunk */ }
        }
    }

    return { content, toolCalls: [...toolCallsByIndex.values()] };
}

// Back-compat helper for callers that only ever want the text reply.
export async function requestReply (messages: ChatMessage[]): Promise<string>
{
    return (await requestChat(messages)).content;
}

// Nickname helpers re-exported here, so the game scenes get them through the import they already have.
export { nickInstruction, scoreAddressInstruction, addressPrefix, playerNick } from './nick';
export { reportTask } from './progress';
export { playerGender } from '../lib/session';
