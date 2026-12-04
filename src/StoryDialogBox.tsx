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
}

export function StoryDialogBox ()
{
    const [state, setState] = useState<StoryDialogState>({ open: false });
    const [active, setActive] = useState(false);

    useEffect(() => {
        const onState = (next: StoryDialogState) => setState(next);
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

    return (
        <div className={`dialog-box story-dialog-box ${character ? '' : 'dialog-box-no-portrait'} ${active ? 'is-active' : ''}`}>
            {character && (
                <div
                    className="dialog-portrait dialog-portrait-sprite"
                    style={{ backgroundImage: `url(${character.sheetUrl})` }}
                />
            )}
            <div className="dialog-namebar">{state.speaker ?? ''}</div>
            <div className="dialog-text">{state.text ?? ''}</div>
        </div>
    );
}
