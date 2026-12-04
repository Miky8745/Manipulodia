import tadeasSheetUrl from './sprites/characters/tadeas.png';
import zenaSheetUrl from './sprites/characters/tadeas-zena.png';

export type CharacterId = 'tadeas' | 'zena';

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
    { id: 'zena', label: 'Zuzka', sheetUrl: zenaSheetUrl, aspect: 256 / 384 }
];

export function isCharacterId (value: string | null): value is CharacterId
{
    return CHARACTERS.some((c) => c.id === value);
}
