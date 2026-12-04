import { useEffect, useState } from 'react';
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
}

export function StoryDialogBox ()
{
    const [state, setState] = useState<StoryDialogState>({ open: false });
    const [active, setActive] = useState(false);
    const [answer, setAnswer] = useState('');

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

    // The answer field steals keyboard focus, so the game's WASD capture
    // (and ESC/ENTER/SPACE advance shortcuts) must stand down while it's
    // open, same as the dev console does.
    useEffect(() => {
        const askingOpenAnswer = state.open && !!state.askOpenAnswer;
        EventBus.emit('console-toggle', askingOpenAnswer);
        if (askingOpenAnswer) return () => { EventBus.emit('console-toggle', false); };
    }, [state.open, state.askOpenAnswer]);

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
        <div className={`dialog-box story-dialog-box ${hasPortrait ? '' : 'dialog-box-no-portrait'} ${active ? 'is-active' : ''}`}>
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
            {state.askOpenAnswer && (
                <div className="dialog-answer-row">
                    <input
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
