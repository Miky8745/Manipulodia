import { useEffect, useRef, useState } from 'react';
import { EventBus } from '../game/EventBus';
import { isTaskDone } from '../ai/progress';
import { SECTIONS, type GameLocation } from '../ai/sections';
import { GAMEMODE_KEY } from '../pages/GamemodePage';
import { CHALET_PENDING_KEY } from '../game/scenes/playdemo/introStory';

const KEY = 'manipulodia-section-popups-v1'; // { sectionId: { start?: true, end?: true } }
const SHOW_MS = 2600;
const load = (): Record<string, { start?: boolean, end?: boolean }> => { try { return JSON.parse(localStorage.getItem(KEY) ?? '{}'); } catch { return {}; } };
const save = (id: string, what: 'start' | 'end') => { try { const m = load(); m[id] = { ...m[id], [what]: true }; localStorage.setItem(KEY, JSON.stringify(m)); } catch { /* storage blocked */ } };

// Story mode only: a "Welcome!"-style pop-up at the start and at the end of every section, shown in the place where its task is.
// The player is frozen while it is up (so e.g. the maze intro walk waits).
export function SectionPopups ()
{
    const [storyMode] = useState(() => { try { return localStorage.getItem(GAMEMODE_KEY) === 'pribehovka'; } catch { return false; } });
    const [popup, setPopup] = useState<{ title: string, sub: string, n: number } | null>(null);
    const loc = useRef<GameLocation>('other');
    const introDone = useRef((() => { try { return localStorage.getItem(CHALET_PENDING_KEY) !== '1'; } catch { return true; } })());
    const outro = useRef(false);
    const busy = useRef(false);

    useEffect(() => {
        if (!storyMode) return;
        const check = () => {
            if (busy.current || !introDone.current || outro.current) return;
            if (document.querySelector('.story-dialog-box')) return; // the dialog of the last scene is still up
            const shown = load();
            const current = SECTIONS.find(s => !s.ids.every(isTaskDone));
            for (const s of SECTIONS)
            {
                if (!s.loc || s.loc !== loc.current) continue;
                const done = s.ids.every(isTaskDone);
                const kind = done && !shown[s.id]?.end ? 'end' : (!done && s === current && !shown[s.id]?.start ? 'start' : null);
                if (!kind) continue;
                save(s.id, kind);
                busy.current = true;
                EventBus.emit('player-freeze', true);
                setPopup({ title: s.title, sub: kind === 'start' ? 'Začátek sekce' : 'Konec sekce', n: Date.now() });
                window.setTimeout(() => { setPopup(null); busy.current = false; EventBus.emit('player-freeze', false); }, SHOW_MS);
                return;
            }
        };
        const onLoc = (l: GameLocation) => { loc.current = l; check(); };
        const onIntro = () => { introDone.current = true; check(); };
        const onOutro = (on: boolean) => { outro.current = on; };
        EventBus.on('location', onLoc);
        EventBus.on('intro-done', onIntro);
        EventBus.on('outro-active', onOutro);
        const id = window.setInterval(check, 700);
        return () => { EventBus.off('location', onLoc); EventBus.off('intro-done', onIntro); EventBus.off('outro-active', onOutro); window.clearInterval(id); };
    }, [storyMode]);

    if (!popup) return null;
    return (
        <div key={popup.n} className="konec-popup-backdrop">
            <div className="konec-popup">{popup.title}<div className="section-popup-sub">{popup.sub}</div></div>
        </div>
    );
}
