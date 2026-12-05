import { useEffect, useRef, useState } from 'react';
import defaultSystemPrompt from '../system_prompts/default.prompt?raw';
import { apiFetch } from '../lib/apiFetch';

interface ChatMessage
{
    role: 'user' | 'assistant' | 'system';
    content: string;
}

export function ChatPanel()
{
    const [messages, setMessages] = useState<ChatMessage[]>([]);
    const [input, setInput] = useState('');
    const [models, setModels] = useState<string[]>([]);
    const [model, setModel] = useState('');
    const [isStreaming, setIsStreaming] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const scrollRef = useRef<HTMLDivElement | null>(null);

    useEffect(() => {
        apiFetch('/api/models')
            .then(res => res.json())
            .then(data => {
                const ids: string[] = (data?.data ?? [])
                    .map((m: { id: string }) => m.id)
                    .filter((id: string) => !id.includes('embedding'));
                setModels(ids);
                if (ids.length > 0) setModel(ids[0]);
            })
            .catch(() => { /* model list is optional */ });
    }, []);

    useEffect(() => {
        scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight });
    }, [messages]);

    const sendMessage = async () =>
    {
        const content = input.trim();
        if (!content || isStreaming) return;

        const nextMessages: ChatMessage[] = [...messages, { role: 'user', content }];
        setMessages([...nextMessages, { role: 'assistant', content: '' }]);
        setInput('');
        setIsStreaming(true);
        setError(null);

        try
        {
            const systemMessage: ChatMessage = { role: 'system', content: defaultSystemPrompt.trim() };

            const response = await apiFetch('/api/chat', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ messages: [systemMessage, ...nextMessages], model: model || undefined })
            });

            if (!response.ok || !response.body)
            {
                const text = await response.text().catch(() => '');
                let message = text || `Request failed with ${response.status}`;
                try { message = JSON.parse(text).error || message; } catch { /* not JSON */ }
                throw new Error(message);
            }

            const reader = response.body.getReader();
            const decoder = new TextDecoder();
            let buffer = '';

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
                        const parsed = JSON.parse(payload);
                        const delta = parsed?.choices?.[0]?.delta?.content ?? '';
                        if (delta)
                        {
                            setMessages(prev => {
                                const updated = [...prev];
                                const last = updated[updated.length - 1];
                                updated[updated.length - 1] = { ...last, content: last.content + delta };
                                return updated;
                            });
                        }
                    }
                    catch
                    {
                        // ignore malformed SSE chunks
                    }
                }
            }
        }
        catch (err)
        {
            setError(err instanceof Error ? err.message : String(err));
            setMessages(prev => {
                const last = prev[prev.length - 1];
                return last?.role === 'assistant' && last.content === '' ? prev.slice(0, -1) : prev;
            });
        }
        finally
        {
            setIsStreaming(false);
        }
    };

    const onKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) =>
    {
        if (e.key === 'Enter' && !e.shiftKey)
        {
            e.preventDefault();
            sendMessage();
        }
    };

    return (
        <div className="chat-panel">
            <div className="chat-header">
                <span>Chat</span>
                {models.length > 0 && (
                    <select value={model} onChange={e => setModel(e.target.value)}>
                        {models.map(id => <option key={id} value={id}>{id}</option>)}
                    </select>
                )}
            </div>

            <div className="chat-messages" ref={scrollRef}>
                {messages.map((m, i) => (
                    <div key={i} className={`chat-message chat-message-${m.role}`}>
                        <strong>{m.role === 'user' ? 'You' : 'Assistant'}</strong>
                        <p>{m.content}</p>
                    </div>
                ))}
            </div>

            {error && <div className="chat-error">{error}</div>}

            <div className="chat-input">
                <textarea
                    value={input}
                    onChange={e => setInput(e.target.value)}
                    onKeyDown={onKeyDown}
                    placeholder="Type a message..."
                    rows={2}
                />
                <button onClick={sendMessage} disabled={isStreaming || !input.trim()}>
                    {isStreaming ? 'Sending…' : 'Send'}
                </button>
            </div>
        </div>
    );
}
