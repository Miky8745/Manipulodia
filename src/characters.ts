import tadeasSheetUrl from './sprites/characters/tadeas.png';
import zenaSheetUrl from './sprites/characters/tadeas-zena.png';
import alzakSheetUrl from './sprites/characters/alzak.png';
import lukasSheetUrl from './sprites/characters/lukas.png';
import mikulasSheetUrl from './sprites/characters/mikulas.png';
import ondraSheetUrl from './sprites/characters/ondra.png';
import prusaSheetUrl from './sprites/characters/prusa.png';
import robotSheetUrl from './sprites/characters/robot.png';
import stepanSheetUrl from './sprites/characters/stepan.png';
import tomasSheetUrl from './sprites/characters/tomas.png';

export type CharacterId = 'tadeas' | 'zena' | 'alzak' | 'lukas' | 'mikulas' | 'ondra' | 'prusa' | 'robot' | 'stepan' | 'tomas';

export interface CharacterInfo
{
    id: CharacterId;
    label: string;
    // All sheets are 4x4 grids; frame 0 (top-left) is the front-facing idle pose.
    sheetUrl: string;
    // Frame width / height, used for the preview card aspect ratio.
    aspect: number;
}

export const CHARACTERS: CharacterInfo[] = [
    { id: 'tadeas', label: 'Tadeáš', sheetUrl: tadeasSheetUrl, aspect: 456 / 591 },
    { id: 'zena', label: 'Zuzka', sheetUrl: zenaSheetUrl, aspect: 256 / 384 },
    { id: 'alzak', label: 'Alzak', sheetUrl: alzakSheetUrl, aspect: 128 / 171 },
    { id: 'lukas', label: 'Lukáš', sheetUrl: lukasSheetUrl, aspect: 128 / 171 },
    { id: 'mikulas', label: 'Mikuláš', sheetUrl: mikulasSheetUrl, aspect: 128 / 171 },
    { id: 'ondra', label: 'Ondra', sheetUrl: ondraSheetUrl, aspect: 128 / 171 },
    { id: 'prusa', label: 'Průša', sheetUrl: prusaSheetUrl, aspect: 128 / 171 },
    { id: 'robot', label: 'Robot', sheetUrl: robotSheetUrl, aspect: 128 / 171 },
    { id: 'stepan', label: 'Štěpán', sheetUrl: stepanSheetUrl, aspect: 128 / 171 },
    { id: 'tomas', label: 'Tomáš', sheetUrl: tomasSheetUrl, aspect: 128 / 171 }
];

export function isCharacterId (value: string | null): value is CharacterId
{
    return CHARACTERS.some((c) => c.id === value);
}
