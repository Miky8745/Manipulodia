// Single client for the /api/chat backend, shared by the Instagram/WhatsApp personas (dm.ts)
// and the old man in the park (storySequence.ts).
export interface ChatMessage { role: 'system' | 'user' | 'assistant'; content: string; }

// One full model reply (the SSE stream collected into a string). Throws on HTTP errors.
export async function requestReply (messages: ChatMessage[]): Promise<string>
{
    const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messages })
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
    let reply = '';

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
            try { reply += JSON.parse(payload)?.choices?.[0]?.delta?.content ?? ''; }
            catch { /* ignore malformed SSE chunk */ }
        }
    }

    return reply;
}
