import { useEffect, useState } from 'react';
import { notify } from '../notify/notice';

// "Mamka" is a scripted WhatsApp-only contact: 1 s after /whatsapp opens she sends one message pointing the player
// to the "Manipulace? Jak se bránit" page in the in-game Google. It happens once per game (restart clears it).
export const MAMKA_ID = 'mamka';
export const MAMKA_NAME = 'Mamka';
export const MAMKA_DELAY_MS = 1000;
const KEY = 'wa-mamka-v1';

interface MamkaState { delivered: boolean; unread: boolean; deliveredAt?: number; }

function load (): MamkaState
{
    try { return { delivered: false, unread: false, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') }; }
    catch { return { delivered: false, unread: false }; }
}

const save = (state: MamkaState) => { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* storage blocked */ } };

export const mamkaText = (playerName: string) => `${playerName}, mrkni se prosím na tuhle stránku o manipulaci, ať si dáváš na internetu pozor 💛`;
export const MAMKA_LINK_TITLE = 'Manipulace? Jak se bránit';

// Older chat between Mamka and the player, shown from the start: the oldest message is 10 days old.
interface HistoryMsg { from: 'me' | 'them'; text: string; daysAgo: number; time: string; }
export const MAMKA_HISTORY: HistoryMsg[] = [
    { from: 'them', daysAgo: 10, time: '16:42', text: 'Ahoj, jak bylo dneska ve škole? 😊' },
    { from: 'me', daysAgo: 10, time: '16:55', text: 'Dobrý, psali jsme test z matiky' },
    { from: 'them', daysAgo: 10, time: '16:56', text: 'A jak to dopadlo?' },
    { from: 'me', daysAgo: 10, time: '17:03', text: 'Asi na dvojku' },
    { from: 'them', daysAgo: 10, time: '17:04', text: 'Super, hlavně že to máš za sebou 💪' },
    { from: 'them', daysAgo: 7, time: '18:20', text: 'Nezapomeň, že v sobotu jedeme k babičce.' },
    { from: 'me', daysAgo: 7, time: '18:31', text: 'Jo, vím, jedu s váma' },
    { from: 'them', daysAgo: 7, time: '18:32', text: 'Dobře, vezmi si něco teplého na sebe 🧥' },
    { from: 'them', daysAgo: 4, time: '15:10', text: 'Večeře bude v 6, dělám tvoje oblíbené těstoviny 🍝' },
    { from: 'me', daysAgo: 4, time: '15:12', text: 'Mňam, díky mami ❤️' },
    { from: 'them', daysAgo: 2, time: '20:05', text: 'Ať nezapomenu: hesla ani osobní věci nikomu cizímu na internetu nedávej, ano?' },
    { from: 'me', daysAgo: 2, time: '20:14', text: 'Neboj, vím to' },
    { from: 'them', daysAgo: 2, time: '20:15', text: 'Mám tě ráda 💛' }
];

// Day heading for a message `daysAgo` days back ("Dnes", "Včera", otherwise the date, e.g. "25. listopadu").
export function dayLabel (daysAgo: number)
{
    if (daysAgo === 0) return 'Dnes';
    if (daysAgo === 1) return 'Včera';
    const d = new Date();
    d.setDate(d.getDate() - daysAgo);
    return d.toLocaleDateString('cs-CZ', { day: 'numeric', month: 'long' });
}

export const clockOf = (at: number) => new Date(at).toLocaleTimeString('cs-CZ', { hour: '2-digit', minute: '2-digit' });

export function useMamka (playerName: string)
{
    const [state, setState] = useState(load);

    useEffect(() => {
        if (state.delivered) return;
        const timer = window.setTimeout(() => {
            const next = { delivered: true, unread: true, deliveredAt: Date.now() };
            save(next);
            setState(next);
            notify({ app: 'whatsapp', title: MAMKA_NAME, text: mamkaText(playerName), thread: MAMKA_ID });
        }, MAMKA_DELAY_MS);
        return () => window.clearTimeout(timer);
    }, [state.delivered, playerName]);

    const markRead = () => setState(prev =>
    {
        if (!prev.unread) return prev;
        const next = { ...prev, unread: false };
        save(next);
        return next;
    });

    return { ...state, markRead };
}
