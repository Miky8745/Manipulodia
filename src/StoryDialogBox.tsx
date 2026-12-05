import { useEffect, useRef, useState } from 'react';
import { EventBus } from './game/EventBus';
import { CHARACTERS, isCharacterId } from './characters';
import '@fontsource/press-start-2p/latin-ext-400.css';
import '@fontsource/press-start-2p/latin-400.css';

interface StoryDialogState
{
    open: boolean;
    speaker?: string;
    text?: string;
    character?: string;
    portraitUrl?: string;
    portraitClass?: string;
    askOpenAnswer?: boolean;
    busy?: boolean;
    score?: number;
    raised?: boolean;
}

export function StoryDialogBox ()
{
    const [state, setState] = useState<StoryDialogState>({ open: false });
    const [active, setActive] = useState(false);
    const [answer, setAnswer] = useState('');
    const inputRef = useRef<HTMLInputElement>(null);

    useEffect(() => {
        if (state.open && state.askOpenAnswer && !state.busy) inputRef.current?.focus();
    }, [state.open, state.askOpenAnswer, state.busy]);

    useEffect(() => {
        const onState = (next: StoryDialogState) => { setState(next); setAnswer(''); };
        EventBus.on('story-dialog-state', onState);
        return () => { EventBus.off('story-dialog-state', onState); };
    }, []);

    useEffect(() => {
        if (!state.open)
        {
            setActive(false);
            return;
        }
        const t = window.setTimeout(() => setActive(true), 30);
        return () => window.clearTimeout(t);
    }, [state.open]);

    if (!state.open) return null;

    const character = isCharacterId(state.character ?? null)
        ? CHARACTERS.find(c => c.id === state.character)
        : undefined;
    const hasPortrait = !!character || !!state.portraitUrl;

    const submitAnswer = () => {
        if (state.busy) return;
        const trimmed = answer.trim();
        if (!trimmed) return;
        EventBus.emit('story-dialog-answer', trimmed);
        setAnswer('');
    };

    return (
        <div className={`dialog-box story-dialog-box ${hasPortrait ? '' : 'dialog-box-no-portrait'} ${active ? 'is-active' : ''} ${state.raised ? 'story-dialog-raised' : ''}`}>
            {state.portraitUrl ? (
                <div
                    className={`dialog-portrait ${state.portraitClass ?? ''}`}
                    style={{ backgroundImage: `url(${state.portraitUrl})` }}
                />
            ) : character && (
                <div
                    className="dialog-portrait dialog-portrait-sprite"
                    style={{ backgroundImage: `url(${character.sheetUrl})` }}
                />
            )}
            <div className="dialog-namebar">{state.speaker ?? ''}</div>
            <div className="dialog-text">{state.text ?? ''}</div>
            {typeof state.score === 'number' && (
                <div className={`dialog-score ${state.score >= 0 ? 'dialog-score-positive' : 'dialog-score-negative'}`}>
                    Skóre: {state.score > 0 ? `+${state.score}` : state.score} / 5
                </div>
            )}
            {state.askOpenAnswer && (
                <div className="dialog-answer-row">
                    <input
                        ref={inputRef}
                        type="text"
                        className="dialog-answer-input"
                        value={answer}
                        onChange={e => setAnswer(e.target.value)}
                        onKeyDown={e => { if (e.key === 'Enter') submitAnswer(); }}
                        placeholder="Napiš svou odpověď..."
                        disabled={state.busy}
                        autoFocus
                    />
                    <button className="dialog-answer-submit" onClick={submitAnswer} disabled={state.busy}>
                        Odeslat
                    </button>
                </div>
            )}
        </div>
    );
}
