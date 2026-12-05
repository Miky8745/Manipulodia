import { useEffect, useRef, useState } from 'react';
import '@fontsource/press-start-2p/latin-ext-400.css';
import '@fontsource/press-start-2p/latin-400.css';
import backdropUrl from '../sprites/environments/internet.jpg';
import robotSheetUrl from '../sprites/characters/robot.png';

interface DialogChoice
{
    label: string;
    next: string;
}

interface DialogNode
{
    id: string;
    speaker: string;
    portrait?: 'robot' | 'you';
    text: string;
    next?: string;
    choices?: DialogChoice[];
}

// Small branching demo script, Wynncraft-style: cinematic letterbox,
// typewriter text, a name plate, and choices that get echoed back
// as a line of your own before the NPC replies.
const SCRIPT: Record<string, DialogNode> = {
    start: {
        id: 'start',
        speaker: 'ROBOT',
        portrait: 'robot',
        text: 'Vítej v mém systému, poutníku. Co tě přivádí do online světa?',
        choices: [
            { label: 'Chci se naučit programovat.', next: 'echo-learn' },
            { label: 'Jen se tu courám.', next: 'echo-roam' }
        ]
    },
    'echo-learn': {
        id: 'echo-learn',
        speaker: 'TY',
        portrait: 'you',
        text: 'Chci se naučit programovat.',
        next: 'reply-learn'
    },
    'reply-learn': {
        id: 'reply-learn',
        speaker: 'ROBOT',
        portrait: 'robot',
        text: 'Výborně! Tady najdeš úlohy pro každou úroveň. Pojď, ukážu ti víc.',
        next: 'warning'
    },
    'echo-roam': {
        id: 'echo-roam',
        speaker: 'TY',
        portrait: 'you',
        text: 'Jen se tu courám.',
        next: 'reply-roam'
    },
    'reply-roam': {
        id: 'reply-roam',
        speaker: 'ROBOT',
        portrait: 'robot',
        text: 'I tak tu něco najdeš. Jen se nenech zlákat kočkou.',
        next: 'warning'
    },
    warning: {
        id: 'warning',
        speaker: 'ROBOT',
        portrait: 'robot',
        text: 'Měj se na pozoru, ne všechno je zde tak, jak se zdá...',
        choices: [
            { label: 'Rozumím.', next: 'end' },
            { label: 'To znělo děsivě.', next: 'end' }
        ]
    },
    end: {
        id: 'end',
        speaker: 'ROBOT',
        portrait: 'robot',
        text: 'Zatím sbohem, cestovateli.'
    }
};

const TYPE_MS = 22;

function DialogPage ()
{
    const [nodeId, setNodeId] = useState('start');
    const [shownChars, setShownChars] = useState(0);
    const [active, setActive] = useState(false);
    const intervalRef = useRef<number | null>(null);

    const node = SCRIPT[nodeId];
    const typingDone = shownChars >= node.text.length;

    useEffect(() => {
        // Letterbox + panel slide in shortly after mount.
        const t = window.setTimeout(() => setActive(true), 80);
        return () => window.clearTimeout(t);
    }, []);

    useEffect(() => {
        setShownChars(0);
        if (intervalRef.current) window.clearInterval(intervalRef.current);
        intervalRef.current = window.setInterval(() => {
            setShownChars(count => {
                if (count >= node.text.length)
                {
                    if (intervalRef.current) window.clearInterval(intervalRef.current);
                    return count;
                }
                return count + 1;
            });
        }, TYPE_MS);
        return () => { if (intervalRef.current) window.clearInterval(intervalRef.current); };
    }, [nodeId, node.text]);

    const advance = () =>
    {
        if (!typingDone)
        {
            setShownChars(node.text.length);
            return;
        }
        if (node.choices) return;
        if (node.next) setNodeId(node.next);
    };

    const restart = () => setNodeId('start');

    const atEnd = typingDone && !node.choices && !node.next;

    return (
        <div id="app" className="dialog-demo-page">
            <img className="dialog-demo-backdrop" src={backdropUrl} alt="" />

            <div className={`dialog-letterbox dialog-letterbox-top ${active ? 'is-active' : ''}`} />
            <div className={`dialog-letterbox dialog-letterbox-bottom ${active ? 'is-active' : ''}`} />

            <div className={`dialog-box ${active ? 'is-active' : ''}`} onClick={advance}>
                <div
                    className={`dialog-portrait dialog-portrait-${node.portrait ?? 'robot'}`}
                    style={node.portrait !== 'you' ? { backgroundImage: `url(${robotSheetUrl})` } : undefined}
                >
                    {node.portrait === 'you' && <span className="dialog-portrait-you-glyph">?</span>}
                </div>

                <div className="dialog-namebar">{node.speaker}</div>

                <div className="dialog-text">
                    {node.text.slice(0, shownChars)}
                    {!typingDone && <span className="dialog-caret">█</span>}
                </div>

                {typingDone && node.choices && (
                    <div className="dialog-choices" onClick={e => e.stopPropagation()}>
                        {node.choices.map(choice => (
                            <button
                                key={choice.label}
                                className="dialog-choice-button"
                                onClick={() => setNodeId(choice.next)}
                            >
                                {choice.label}
                            </button>
                        ))}
                    </div>
                )}

                {typingDone && !node.choices && !atEnd && (
                    <div className="dialog-continue">▼</div>
                )}

                {atEnd && (
                    <button className="dialog-restart-button" onClick={e => { e.stopPropagation(); restart(); }}>
                        Znovu od začátku
                    </button>
                )}
            </div>
        </div>
    );
}

export default DialogPage;
