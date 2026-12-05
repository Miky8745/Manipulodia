import { useEffect } from 'react';
import { GAMEMODE_KEY, internetQuestDone } from '../ai/sections';
import { TASKS_CHANGED_EVENT } from '../ai/progress';
import { CONTACT_SCORED_EVENT } from '../instagram/judge';
import { withBase } from '../lib/basePath';

const storyMode = () => { try { return localStorage.getItem(GAMEMODE_KEY) === 'pribehovka'; } catch { return false; } };

// Story mode: once the online questline is over (every chat - Eliška, the contest, Marek - has a clear
// outcome, or the player got hacked - see sections.ts's internetQuestDone), this app window closes itself
// and returns to the PC, the same place the "Zpět na PC" button goes. GameCompleteModal (mounted on /play)
// picks up the exact same condition there and plays the chapter's closing sequence.
export function useAutoCloseOnlineQuest (playerId: string)
{
    useEffect(() => {
        if (!storyMode()) return;
        let timer = 0;
        const check = () =>
        {
            if (!internetQuestDone()) return;
            // Don't rip a report's result pop-up away mid-read; try again shortly once it's closed.
            if (document.querySelector('.report-modal-backdrop')) { window.clearTimeout(timer); timer = window.setTimeout(check, 800); return; }
            window.location.href = withBase(`/play?postava=${playerId}&pc=1`);
        };
        check();
        window.addEventListener(TASKS_CHANGED_EVENT, check);
        window.addEventListener(CONTACT_SCORED_EVENT, check);
        const poll = window.setInterval(check, 1500);
        return () => {
            window.clearTimeout(timer);
            window.clearInterval(poll);
            window.removeEventListener(TASKS_CHANGED_EVENT, check);
            window.removeEventListener(CONTACT_SCORED_EVENT, check);
        };
    }, [playerId]);
}
