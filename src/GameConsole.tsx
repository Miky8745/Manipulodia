import { useEffect, useRef, useState } from 'react';
import { EventBus } from './game/EventBus';
import defaultSystemPrompt from './system_prompts/default.prompt?raw';

interface ConsoleMessage
{
    role: 'user' | 'assistant' | 'tool';
    content: string;
}

interface ToolCall
{
    id: string;
    name: string;
    arguments: string;
}

interface ApiMessage
{
    role: string;
    content: string | null;
    tool_calls?: { id: string, type: 'function', function: { name: string, arguments: string } }[];
    tool_call_id?: string;
}

const FADE_DELAY_MS = 8000;

const TOOLS = [
    {
        type: 'function',
        function: {
            name: 'test_tool',
            description: 'A simple test tool. Call this whenever the user asks to call, run, or test "the test tool".',
            parameters: { type: 'object', properties: {}, additionalProperties: false }
        }
    }
];

async function runTool (name: string): Promise<string>
{
    if (name === 'test_tool')
    {
        await new Promise(resolve => setTimeout(resolve, 600));
        return 'Test tool executed successfully.';
    }

    return `Unknown tool: ${name}`;
}

// The upstream model doesn't reliably emit structured tool_calls, so match
// obvious "call <tool>" phrasing directly and skip the model for those.
const DIRECT_TOOL_TRIGGERS: { pattern: RegExp, name: string }[] = [
    { pattern: /\btest[ _]?tool\b/i, name: 'test_tool' }
];

function matchDirectTool (content: string): string | null
{
    const match = DIRECT_TOOL_TRIGGERS.find(t => t.pattern.test(content));
    return match ? match.name : null;
}

export function GameConsole()
{
    const [open, setOpen] = useState(false);
    const [input, setInput] = useState('');
    const [history, setHistory] = useState<ConsoleMessage[]>([]);
    const [faded, setFaded] = useState(false);
    const inputRef = useRef<HTMLInputElement | null>(null);
    const fadeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

    useEffect(() => {
        const onKeyDown = (e: KeyboardEvent) =>
        {
            if (!open && e.key.toLowerCase() === 't')
            {
                e.preventDefault();
                setOpen(true);
            }
        };

        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, [open]);

    useEffect(() => {
        EventBus.emit('console-toggle', open);

        if (open)
        {
            setFaded(false);
            if (fadeTimer.current) clearTimeout(fadeTimer.current);
            requestAnimationFrame(() => inputRef.current?.focus());
        }
    }, [open]);

    const resetFadeTimer = () =>
    {
        setFaded(false);
        if (fadeTimer.current) clearTimeout(fadeTimer.current);
        fadeTimer.current = setTimeout(() => setFaded(true), FADE_DELAY_MS);
    };

    const appendLine = (role: ConsoleMessage['role'], content: string) =>
    {
        setHistory(prev => [...prev, { role, content }]);
        resetFadeTimer();
    };

    // Streams one assistant turn into a new history entry, returning any
    // tool calls the model asked to make so the caller can execute them.
    const streamTurn = async (apiMessages: ApiMessage[]): Promise<{ content: string, toolCalls: ToolCall[] }> =>
    {
        setHistory(prev => [...prev, { role: 'assistant', content: '' }]);

        const response = await fetch('/api/chat', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ messages: apiMessages, tools: TOOLS })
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
        let content = '';
        const toolCalls: ToolCall[] = [];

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
                    const delta = parsed?.choices?.[0]?.delta ?? {};

                    if (delta.content)
                    {
                        content += delta.content;
                        setHistory(prev => {
                            const updated = [...prev];
                            const last = updated[updated.length - 1];
                            updated[updated.length - 1] = { ...last, content: last.content + delta.content };
                            return updated;
                        });
                        resetFadeTimer();
                    }

                    for (const tc of delta.tool_calls ?? [])
                    {
                        const index = tc.index ?? 0;
                        toolCalls[index] ??= { id: '', name: '', arguments: '' };
                        if (tc.id) toolCalls[index].id = tc.id;
                        if (tc.function?.name) toolCalls[index].name += tc.function.name;
                        if (tc.function?.arguments) toolCalls[index].arguments += tc.function.arguments;
                    }
                }
                catch
                {
                    // ignore malformed SSE chunks
                }
            }
        }

        if (toolCalls.length === 0 && content === '')
        {
            // Nothing streamed back (e.g. the model only emitted tool calls
            // in a non-content delta shape) — drop the empty placeholder.
            setHistory(prev => prev.slice(0, -1));
        }

        return { content, toolCalls };
    };

    const runToolDirectly = async (name: string) =>
    {
        appendLine('tool', `⚙ Running ${name}…`);
        const result = await runTool(name);
        setHistory(prev => {
            const updated = [...prev];
            updated[updated.length - 1] = { role: 'tool', content: `✓ ${name} → ${result}` };
            return updated;
        });
        resetFadeTimer();
    };

    const sendMessage = async (userContent: string) =>
    {
        appendLine('user', userContent);
        resetFadeTimer();

        const directTool = matchDirectTool(userContent);
        if (directTool)
        {
            await runToolDirectly(directTool);
            return;
        }

        const systemMessage: ApiMessage = { role: 'system', content: defaultSystemPrompt.trim() };
        const apiMessages: ApiMessage[] = [systemMessage, { role: 'user', content: userContent }];

        try
        {
            let { content, toolCalls } = await streamTurn(apiMessages);

            // Follow the tool-call chain until the model answers with plain content.
            while (toolCalls.length > 0)
            {
                apiMessages.push({
                    role: 'assistant',
                    content: content || null,
                    tool_calls: toolCalls.map(tc => ({
                        id: tc.id,
                        type: 'function' as const,
                        function: { name: tc.name, arguments: tc.arguments }
                    }))
                });

                for (const tc of toolCalls)
                {
                    appendLine('tool', `⚙ Running ${tc.name}…`);
                    const result = await runTool(tc.name);
                    setHistory(prev => {
                        const updated = [...prev];
                        updated[updated.length - 1] = { role: 'tool', content: `✓ ${tc.name} → ${result}` };
                        return updated;
                    });
                    apiMessages.push({ role: 'tool', tool_call_id: tc.id, content: result });
                }

                ({ content, toolCalls } = await streamTurn(apiMessages));
            }
        }
        catch (err)
        {
            const message = err instanceof Error ? err.message : String(err);
            appendLine('assistant', `Error: ${message}`);
        }
    };

    const onInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) =>
    {
        e.stopPropagation();

        if (e.key === 'Enter')
        {
            e.preventDefault();
            const content = input.trim();
            setOpen(false);
            setInput('');
            if (content) sendMessage(content);
        }
        else if (e.key === 'Escape')
        {
            e.preventDefault();
            setOpen(false);
            setInput('');
        }
    };

    const visibleHistory = history.slice(-6);
    const showHistory = visibleHistory.length > 0 && (open || !faded);

    const prefixFor = (role: ConsoleMessage['role']) => role === 'user' ? '>' : role === 'tool' ? '⚙' : 'AI';

    return (
        <div className="game-console">
            {showHistory && (
                <div className={`game-console-history${open ? '' : ' game-console-history-dim'}`}>
                    {visibleHistory.map((m, i) => (
                        <div key={i} className={`game-console-line game-console-${m.role}`}>
                            <span className="game-console-prefix">{prefixFor(m.role)}</span> {m.content}
                        </div>
                    ))}
                </div>
            )}

            {open && (
                <input
                    ref={inputRef}
                    className="game-console-input"
                    value={input}
                    onChange={e => setInput(e.target.value)}
                    onKeyDown={onInputKeyDown}
                    onBlur={() => setOpen(false)}
                    placeholder="Type a message… (Enter to send, Esc to cancel)"
                />
            )}
        </div>
    );
}
