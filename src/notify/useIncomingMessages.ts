import { useEffect } from 'react';
import { DM_USERS, MEDIA, canNudge, deliverProactive, generateProactive, type Gender, type Medium } from '../instagram/dm';

const COUNT_KEY = 'incoming-count-v1';
const MAX_PER_SESSION = 5;
const MAX_FAILURES = 2;
const FIRST_DELAY = [30_000, 60_000] as const;
const NEXT_DELAY = [60_000, 120_000] as const;
const between = ([min, max]: readonly [number, number]) => min + Math.random() * (max - min);

// Makes the new accounts write on their own: every minute or two one of them sends a fresh message
// (Instagram, WhatsApp or SMS) that the AI writes in role, and a notice pops up at the top.
// `skip` is the medium of the page the player is on, so its open conversation is never touched.
export function useIncomingMessages (player: Gender, skip?: Medium, enabled = true)
{
    useEffect(() => {
        if (!enabled) return;
        let timer = 0;
        let cancelled = false;
        let failures = 0;

        const schedule = (ms: number) => { timer = window.setTimeout(tick, ms); };

        const tick = async () =>
        {
            if (cancelled) return;
            const sent = Number(sessionStorage.getItem(COUNT_KEY) ?? '0');
            if (sent >= MAX_PER_SESSION || failures >= MAX_FAILURES) return;
            if (document.hidden) { schedule(15_000); return; }

            const options = DM_USERS.flatMap(user => MEDIA.filter(m => m !== skip && canNudge(user, player, m)).map(medium => ({ user, medium })));
            if (options.length === 0) { schedule(60_000); return; }

            const { user, medium } = options[Math.floor(Math.random() * options.length)];
            try
            {
                const reply = await generateProactive(user, player, medium);
                if (cancelled) return;
                if (reply)
                {
                    deliverProactive(user, player, medium, reply);
                    sessionStorage.setItem(COUNT_KEY, String(sent + 1));
                    failures = 0;
                }
                else failures++;
            }
            catch { failures++; /* API not reachable: stay quiet instead of faking messages */ }

            schedule(between(NEXT_DELAY));
        };

        schedule(between(FIRST_DELAY));
        return () => { cancelled = true; window.clearTimeout(timer); };
    }, [player, skip, enabled]);
}
