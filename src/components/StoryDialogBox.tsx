import { useEffect, useRef, useState } from 'react';
import { EventBus } from '../game/EventBus';
import { CHARACTERS, isCharacterId } from '../lib/characters';
import { genderize } from '../lib/session';
import { VirtualKeyboard } from './VirtualKeyboard';
import { NARRATOR_SKIP_S, lockNarrator, narratorLocked, unlockNarrator } from '../lib/narratorLock';
import narrator1 from '../sprites/story/vypravec-1.png';
import narrator2 from '../sprites/story/vypravec-2.png';
import narrator3 from '../sprites/story/vypravec-3.png';
import narrator4 from '../sprites/story/vypravec-4.png';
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
    // Explanation pages: moving on only through the "Další" button, which can be clicked after a short wait.
    nextButton?: boolean;
    // Last line of a conversation: a button (bottom right) with this label that closes the dialog straight away.
    okLabel?: string;
    // The okLabel button can be clicked only after this many seconds (shown in brackets).
    okDelay?: number;
    // 1 - 4: the intro window of a section, with this narrator picture standing left of it
    narrator?: number;
    // Multiple choice: buttons under the text; a click emits story-dialog-choice with the index.
    choices?: string[];
}

const NEXT_DELAY_S = 10;
// Multiple-choice answers can be picked only this many seconds after the question appears.
const CHOICE_DELAY_S = 4;
// The plain "Pokračovat" button (every window with no other button) is the one case that otherwise
// had no reading-time wait at all - same idea as the other delays, just shorter since it's never more
// than a line or two of text.
const POKRACOVAT_DELAY_S = 4;
// Narrator pictures (poses 1 - 4); a dialog gets the narrator window by setting `narrator`.
const NARRATORS = [narrator1, narrator2, narrator3, narrator4];

export function StoryDialogBox ()
{
    const [state, setState] = useState<StoryDialogState>({ open: false });
    const [active, setActive] = useState(false);
    const [answer, setAnswer] = useState('');
    const inputRef = useRef<HTMLInputElement>(null);
    const [waitLeft, setWaitLeft] = useState(0);
    const [choiceWait, setChoiceWait] = useState(0);
    const [okWait, setOkWait] = useState(0);
    const [narratorWait, setNarratorWait] = useState(0);
    const [pokracovatWait, setPokracovatWait] = useState(0);
    // Coarse pointer doesn't change mid-session, so this is read once rather
    // than tracked as a live media query.
    const [isMobile] = useState(() => window.matchMedia('(pointer: coarse)').matches);

    useEffect(() => {
        // On mobile, focusing a real input summons the OS's native keyboard
        // (see VirtualKeyboard's doc comment for why that's a problem here),
        // so the field is left unfocused and the on-screen keyboard below
        // drives `answer` instead.
        if (state.open && state.askOpenAnswer && !state.busy && !isMobile) inputRef.current?.focus();
    }, [state.open, state.askOpenAnswer, state.busy, isMobile]);

    useEffect(() => {
        const onState = (next: StoryDialogState) => { setState(next); setAnswer(''); };
        EventBus.on('story-dialog-state', onState);
        return () => { EventBus.off('story-dialog-state', onState); };
    }, []);

    // Every new question starts the answer countdown again.
    useEffect(() => {
        if (!state.open || !state.choices) { setChoiceWait(0); return; }
        setChoiceWait(CHOICE_DELAY_S);
        const id = window.setInterval(() => setChoiceWait(w => (w > 1 ? w - 1 : (window.clearInterval(id), 0))), 1000);
        return () => window.clearInterval(id);
    }, [state]);

    // A delayed ok button counts down from every new window.
    useEffect(() => {
        if (!state.open || !state.okLabel || !state.okDelay) { setOkWait(0); return; }
        setOkWait(state.okDelay);
        const id = window.setInterval(() => setOkWait(w => (w > 1 ? w - 1 : (window.clearInterval(id), 0))), 1000);
        return () => window.clearInterval(id);
    }, [state]);

    // A narrator window (plain "Pokračovat") can be skipped only after NARRATOR_SKIP_S seconds: the button counts down and
    // Enter / Space / Esc are swallowed meanwhile (before the game or the closing sequence sees them).
    useEffect(() => {
        const plainNarrator = state.open && (state.narrator !== undefined || state.speaker === 'Vypravěč')
            && !state.askOpenAnswer && !state.nextButton && !state.okLabel && !state.choices;
        if (!plainNarrator) { setNarratorWait(0); unlockNarrator(); return; }
        setNarratorWait(NARRATOR_SKIP_S);
        lockNarrator();
        const id = window.setInterval(() => setNarratorWait(w => (w > 1 ? w - 1 : (window.clearInterval(id), 0))), 1000);
        const onKey = (e: KeyboardEvent) => {
            if (narratorLocked() && (e.key === 'Enter' || e.key === ' ' || e.key === 'Escape')) { e.stopImmediatePropagation(); e.preventDefault(); }
        };
        window.addEventListener('keydown', onKey, true);
        return () => { window.clearInterval(id); window.removeEventListener('keydown', onKey, true); };
    }, [state]);

    // Every new explanation page starts the countdown again.
    useEffect(() => {
        if (!state.open || !state.nextButton) { setWaitLeft(0); return; }
        setWaitLeft(NEXT_DELAY_S);
        const id = window.setInterval(() => setWaitLeft(w => (w > 1 ? w - 1 : (window.clearInterval(id), 0))), 1000);
        return () => window.clearInterval(id);
    }, [state]);

    // The plain "Pokračovat" window (no choices/nextButton/okLabel/askOpenAnswer) restarts its own countdown too.
    useEffect(() => {
        const isPlainContinue = state.open && !state.askOpenAnswer && !state.nextButton && !state.okLabel && !state.choices;
        if (!isPlainContinue) { setPokracovatWait(0); return; }
        setPokracovatWait(POKRACOVAT_DELAY_S);
        const id = window.setInterval(() => setPokracovatWait(w => (w > 1 ? w - 1 : (window.clearInterval(id), 0))), 1000);
        return () => window.clearInterval(id);
    }, [state]);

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

    const continueWait = Math.max(narratorWait, pokracovatWait);
    const showKeyboard = isMobile && !!state.askOpenAnswer && !state.busy;

    // Whenever the narrator speaks he gets his own window (never the plain grey one), even if the scene forgot to ask for it.
    const narratorPose = state.narrator ?? (state.speaker === 'Vypravěč' ? 1 : 0);
    const narratorImage = narratorPose ? NARRATORS[Math.min(3, Math.max(0, narratorPose - 1))] : undefined;

    return (
        <div className={`dialog-box story-dialog-box ${hasPortrait ? '' : 'dialog-box-no-portrait'} ${active ? 'is-active' : ''} ${state.raised ? 'story-dialog-raised' : ''} ${state.speaker === 'Vypravěč' ? 'dialog-narrator' : ''} ${narratorImage ? 'dialog-narrator-intro' : ''} ${showKeyboard ? 'dialog-box-fullscreen' : ''}`}>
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
            {narratorImage && <img className="narrator-figure" src={narratorImage} alt="" draggable={false} />}
            <div className="dialog-namebar">{state.speaker ?? ''}</div>
            <div className="dialog-text">{state.speaker === 'Vypravěč' ? genderize(state.text ?? '') : (state.text ?? '')}</div>
            {typeof state.score === 'number' && (
                <div className={`dialog-score ${state.score >= 0 ? 'dialog-score-positive' : 'dialog-score-negative'}`}>
                    Skóre: {state.score > 0 ? `+${state.score}` : state.score}
                </div>
            )}
            {/* Every window without any other button gets "Pokračovat", which does what Enter does (next window). */}
            {!state.askOpenAnswer && !state.nextButton && !state.okLabel && !state.choices && (
                <div className="dialog-next-row">
                    {/* Narrator windows wait 5 s (and block Enter / Space / Esc meanwhile), other plain windows 4 s: the longer one counts. */}
                    <button className="dialog-answer-submit dialog-next-button" disabled={continueWait > 0} onClick={() => EventBus.emit('hud-enter')}>
                        Pokračovat{continueWait > 0 ? ` (${continueWait})` : ''}
                    </button>
                </div>
            )}
            {state.choices && (
                <div className="dialog-choices">
                    {state.choices.map((text, i) => (
                        <button key={i} className="dialog-choice-button" disabled={choiceWait > 0} onClick={() => EventBus.emit('story-dialog-choice', i)}>{genderize(text)}{i === 0 && choiceWait > 0 ? ` (${choiceWait})` : ''}</button>
                    ))}
                </div>
            )}
            {state.okLabel && (
                <div className="dialog-next-row">
                    <button className="dialog-answer-submit dialog-next-button" disabled={okWait > 0} onClick={() => EventBus.emit('story-dialog-ok')}>
                        {state.okLabel}{okWait > 0 ? ` (${okWait})` : ''}
                    </button>
                </div>
            )}
            {state.nextButton && (
                <div className="dialog-next-row">
                    <button
                        className="dialog-answer-submit dialog-next-button"
                        disabled={waitLeft > 0}
                        onClick={() => EventBus.emit('story-dialog-next')}
                    >
                        Další{waitLeft > 0 ? ` (${waitLeft})` : ''}
                    </button>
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
                        autoFocus={!isMobile}
                        readOnly={isMobile}
                        inputMode={isMobile ? 'none' : undefined}
                    />
                    {!isMobile && (
                        <button className="dialog-answer-submit" onClick={submitAnswer} disabled={state.busy}>
                            Odeslat
                        </button>
                    )}
                </div>
            )}
            {showKeyboard && (
                <VirtualKeyboard
                    disabled={state.busy}
                    onChar={c => setAnswer(a => a + c)}
                    onBackspace={() => setAnswer(a => a.slice(0, -1))}
                    onEnter={submitAnswer}
                />
            )}
        </div>
    );
}
