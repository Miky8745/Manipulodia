import type { TaskId } from './progress';

// The chosen game mode (set by the Gamemode page): 'pribehovka' | 'volna'. Story-only features check it.
export const GAMEMODE_KEY = 'manipulodia-gamemode';

// Story sections in the order of the story. `loc` = where the task happens in the game scene (see PlayDemo's 'location' event);
// a section without `loc` gets no start / end pop-up.
export type GameLocation = 'maze' | 'outside' | 'class' | 'room' | 'other';
export interface Section { id: string, ids: TaskId[], loc?: GameLocation, title: string, task: string }

export const SECTIONS: Section[] = [
    { id: 'labyrint', ids: ['labyrint'], loc: 'maze', title: 'Labyrint', task: 'Najdi v labyrintu strejdu u lavičky' },
    { id: 'park', ids: ['park'], loc: 'outside', title: 'Park', task: 'Zajdi na lavičku v parku' },
    { id: 'trida', ids: ['trida'], loc: 'class', title: 'Třída', task: 'Zajdi do školní třídy k Pepovi' },
    { id: 'snap', ids: ['snap-eliska', 'snap-marek'], loc: 'room', title: 'Snapchat', task: 'Zkontroluj Snapchat u postele v pokoji' },
    { id: 'odkaz', ids: ['odkaz'], title: 'SMS', task: 'Zkontroluj nové SMS v mobilu' },
    { id: 'instagram', ids: ['ig-eliska', 'ig-soutez', 'ig-marek'], loc: 'room', title: 'Instagram', task: 'Zkontroluj Instagram na počítači v pokoji' }
];
