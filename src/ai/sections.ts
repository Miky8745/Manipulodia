import { isTaskDone, type TaskId } from './progress';
import { isHacked } from '../lib/hack';

// The chosen game mode (set by the Gamemode page): 'pribehovka' | 'volna'. Story-only features check it.
export const GAMEMODE_KEY = 'manipulodia-gamemode';

// Story sections in the order of the story. `loc` = where the task happens in the game scene (see PlayDemo's 'location' event);
// a section without `loc` gets no start / end pop-up.
export type GameLocation = 'maze' | 'outside' | 'class' | 'room' | 'pen' | 'tree' | 'other';
export interface Section { id: string, ids: TaskId[], loc?: GameLocation, title: string, task: string }

export const SECTIONS: Section[] = [
    { id: 'labyrint', ids: ['labyrint'], loc: 'maze', title: 'Labyrint', task: 'Najdi v labyrintu strejdu u lavičky' },
    { id: 'park', ids: ['park'], loc: 'outside', title: 'Park', task: 'Zajdi na lavičku v parku' },
    { id: 'trida', ids: ['trida'], loc: 'class', title: 'Třída', task: 'Zajdi do školní třídy k Pepovi' },
    { id: 'snap', ids: ['snap-eliska', 'snap-marek'], loc: 'room', title: 'Snapchat', task: 'Zkontroluj Snapchat u postele v pokoji' },
    { id: 'kralikarna', ids: ['kralikarna'], loc: 'pen', title: 'Králíkárna', task: 'Zajdi do králíkárny za babičkou' },
    { id: 'strom', ids: ['strom'], loc: 'tree', title: 'Stromový dům', task: 'Vylez do stromového domu za mamkou Elišky' },
    { id: 'internet', ids: ['odkaz', 'ig-eliska', 'ig-soutez', 'ig-marek'], loc: 'room', title: 'Internet', task: 'Povídej si na Instagramu, WhatsAppu a SMS na počítači v pokoji' }
];

// The online questline's own "done" rule: all three chats (Eliška, the fake contest, Marek) closed, or the
// player got hacked instead. "odkaz" (the scam link) deliberately isn't required here even though it's one
// of the 'internet' section's ids - it only ever gets marked done by actually clicking the link, which
// always sets isHacked() too, so a player who never falls for it could otherwise never finish the chapter.
export const INTERNET_CHAT_IDS: TaskId[] = ['ig-eliska', 'ig-soutez', 'ig-marek'];
export const internetQuestDone = () => INTERNET_CHAT_IDS.every(isTaskDone) || isHacked();
