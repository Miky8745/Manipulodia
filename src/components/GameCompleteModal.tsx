import { useEffect, useRef, useState } from 'react';
import { GAME_COMPLETE_EVENT, isGameComplete, markCompleteShown, completeShown } from '../ai/progress';
import { EventBus } from '../game/EventBus';
import { playerCharacter } from '../apps/player';
import { currentNick, playerGender } from '../lib/session';
import { withBase } from '../lib/basePath';

// Closing speech of the narrator (short windows, so the text stays within the height of his figure).
const speech = (): string[] => [
    `Gratuluji, ${playerGender() === 'f' ? 'došla' : 'došel'} jsi až na konec!`,
    'Poznal jsi, že se manipulace může skrývat v chatu, v odkazu i u cizího člověka venku.',
    'Pamatuj: když ti něco nesedí, zastav se, ověř si to a zeptej se někoho, komu věříš.',
    'Teď se podívej, jak ti to šlo.'
];
const POPUP_MS = 2600;

// Once the player has finished every task (and the last scene's dialog is dismissed): a "Game completed!" pop-up,
// then the narrator's closing words, and then the overview of how the player did opens by itself.
export function GameCompleteModal ()
{
    const [stage, setStage] = useState<'off' | 'popup' | 'speech'>('off');
    const started = useRef(false);
    const page = useRef(0);

    useEffect(() => {
        let timer = 0;
        const check = () => {
            if (started.current || !isGameComplete() || completeShown()) return;
            // Wait until the dialog of the last scene (its score and explanation) has been dismissed.
            if (document.querySelector('.story-dialog-box')) { timer = window.setTimeout(check, 800); return; }
            started.current = true;
            EventBus.emit('outro-active', true);
            EventBus.emit('player-freeze', true);
            setStage('popup');
        };
        check();
        window.addEventListener(GAME_COMPLETE_EVENT, check);
        return () => { window.clearTimeout(timer); window.removeEventListener(GAME_COMPLETE_EVENT, check); };
    }, []);

    // Pop-up first, then the narrator.
    useEffect(() => {
        if (stage !== 'popup') return;
        const t = window.setTimeout(() => {
            page.current = 0;
            EventBus.emit('story-dialog-state', { open: true, speaker: 'Vypravěč', text: speech()[0], narrator: 1 });
            setStage('speech');
        }, POPUP_MS);
        return () => window.clearTimeout(t);
    }, [stage]);

    // Narrator: "Pokračovat" / Enter (hud-enter), Space and Esc move on; after the last window the overview opens.
    useEffect(() => {
        if (stage !== 'speech') return;
        const next = () => {
            const pages = speech();
            if (page.current + 1 < pages.length)
            {
                page.current++;
                EventBus.emit('story-dialog-state', { open: true, speaker: 'Vypravěč', text: pages[page.current], narrator: 1 });
                return;
            }
            EventBus.emit('story-dialog-state', { open: false });
            markCompleteShown();
            const params = new URLSearchParams({ postava: playerCharacter().id });
            const nick = currentNick();
            if (nick) params.set('prezdivka', nick);
            window.location.href = withBase(`/konec?${params.toString()}`);
        };
        const onKey = (e: KeyboardEvent) => { if (e.key === ' ' || e.key === 'Escape') { e.preventDefault(); next(); } };
        EventBus.on('hud-enter', next);
        window.addEventListener('keydown', onKey);
        return () => { EventBus.off('hud-enter', next); window.removeEventListener('keydown', onKey); };
    }, [stage]);

    if (stage !== 'popup') return null;

    return (
        <div className="konec-popup-backdrop">
            <div className="konec-popup">Game completed!</div>
        </div>
    );
}
