import { useEffect, useRef, useState } from 'react';
import { GAME_COMPLETE_EVENT, TASKS_CHANGED_EVENT, isGameComplete, isTaskDone, markCompleteShown, completeShown } from '../ai/progress';
import { GAMEMODE_KEY, INTERNET_CHAT_IDS, internetQuestDone } from '../ai/sections';
import { EventBus } from '../game/EventBus';
import { playerCharacter } from '../apps/player';
import { currentNick, playerGender } from '../lib/session';
import { isHacked } from '../lib/hack';
import { withBase } from '../lib/basePath';
import uvodFoto from '../sprites/story/uvod/uvod-foto.jpg';

// Closing speech of the narrator (short windows, so the text stays within the height of his figure).
// A hacked player first gets the explanation of what happened (EXPLAIN, still in the room in front of the locked computer);
// the closing speech below then starts without repeating it.
const explain = (): string[] => [
    `Klikl${playerGender() === 'f' ? 'a' : ''} jsi na odkaz ze zprávy o výhře a počítač se zamkl.`,
    'Přesně tak to dělají podvodníci: slíbí výhru, a když na odkaz klikneš, snaží se dostat k tvým údajům nebo k tvému zařízení.',
    'Tady šlo jen o ukázku a nic se doopravdy nestalo. Nevadí, právě na chybách se člověk učí.'
];
const speech = (hacked: boolean): string[] => [
    ...(hacked ? [] : [`Gratuluji, ${playerGender() === 'f' ? 'došla' : 'došel'} jsi až na konec!`]),
    'Poznal jsi, že se manipulace může skrývat v chatu, v odkazu i u cizího člověka venku.',
    'Pamatuj: když ti něco nesedí, zastav se, ověř si to a zeptej se někoho, komu věříš.',
    'Tímto hra končí. Teď se podívej, jak ti to šlo.'
];
const POPUP_MS = 3200;
// After the explanation the player stays in the room this long before "Game complete!" starts.
const ROOM_WAIT_MS = 4000;

// Story mode ends once the online questline is over (see sections.ts's internetQuestDone: all three chats closed, or hacked).
const storyMode = () => { try { return localStorage.getItem(GAMEMODE_KEY) === 'pribehovka'; } catch { return false; } };
const finished = () => (storyMode() ? internetQuestDone() : isGameComplete());

// The end: the intro picture with a "Game complete!" pop-up, then the narrator ends the game, and then the page for the pupil
// / public opens (certificate, worksheet, charts and summary).
export function GameCompleteModal ()
{
    const [stage, setStage] = useState<'off' | 'explain' | 'wait' | 'popup' | 'speech'>('off');
    const started = useRef(false);
    const hacked = useRef(false);
    const page = useRef(0);

    useEffect(() => {
        let timer = 0;
        const check = () => {
            if (started.current || !finished() || completeShown()) return;
            // Wait until the dialog of the last scene (its score and explanation) has been dismissed.
            if (document.querySelector('.story-dialog-box')) { window.clearTimeout(timer); timer = window.setTimeout(check, 800); return; }
            started.current = true;
            hacked.current = isHacked() && !INTERNET_CHAT_IDS.every(isTaskDone);
            EventBus.emit('outro-active', true);
            EventBus.emit('player-freeze', true);
            if (hacked.current)
            {
                page.current = 0;
                EventBus.emit('story-dialog-state', { open: true, speaker: 'Vypravěč', text: explain()[0], narrator: 1 });
                setStage('explain');
            }
            else setStage('popup');
        };
        check();
        window.addEventListener(GAME_COMPLETE_EVENT, check);
        window.addEventListener(TASKS_CHANGED_EVENT, check);
        const poll = window.setInterval(check, 1500); // also catches the hack, which is stored by another page
        return () => {
            window.clearTimeout(timer);
            window.clearInterval(poll);
            window.removeEventListener(GAME_COMPLETE_EVENT, check);
            window.removeEventListener(TASKS_CHANGED_EVENT, check);
        };
    }, []);

    // Hacked: after the explanation, a short pause in the room, then the "Game complete!" picture.
    useEffect(() => {
        if (stage !== 'wait') return;
        const t = window.setTimeout(() => setStage('popup'), ROOM_WAIT_MS);
        return () => window.clearTimeout(t);
    }, [stage]);

    // Picture + pop-up first, then the narrator.
    useEffect(() => {
        if (stage !== 'popup') return;
        const t = window.setTimeout(() => {
            page.current = 0;
            EventBus.emit('story-dialog-state', { open: true, speaker: 'Vypravěč', text: speech(hacked.current)[0], narrator: 1 });
            setStage('speech');
        }, POPUP_MS);
        return () => window.clearTimeout(t);
    }, [stage]);

    // Narrator: "Pokračovat" / Enter (hud-enter), Space and Esc move on; after the last window the end page opens.
    useEffect(() => {
        if (stage !== 'speech' && stage !== 'explain') return;
        const next = () => {
            const pages = stage === 'explain' ? explain() : speech(hacked.current);
            if (page.current + 1 < pages.length)
            {
                page.current++;
                EventBus.emit('story-dialog-state', { open: true, speaker: 'Vypravěč', text: pages[page.current], narrator: 1 });
                return;
            }
            EventBus.emit('story-dialog-state', { open: false });
            if (stage === 'explain') { setStage('wait'); return; }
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

    // Explanation and pause happen in the room itself: no picture yet.
    if (stage === 'off' || stage === 'explain' || stage === 'wait') return null;

    return (
        <>
            <div className="konec-photo"><img src={uvodFoto} alt="" draggable={false} /></div>
            {stage === 'popup' && (
                <div className="konec-popup-backdrop konec-popup-backdrop-photo">
                    <div className="konec-popup">Game complete!</div>
                </div>
            )}
        </>
    );
}
