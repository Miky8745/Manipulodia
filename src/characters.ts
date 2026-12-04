import tadeasSheetUrl from './sprites/tadeas.png';
import zenaSheetUrl from './sprites/tadeas-zena.png';
import chinaSheetUrl from './sprites/chinesee-girl.png';

export type CharacterId = 'tadeas' | 'zena' | 'china';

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
    { id: 'china', label: 'Mei', sheetUrl: chinaSheetUrl, aspect: 320 / 480 }
];

export function isCharacterId (value: string | null): value is CharacterId
{
    return CHARACTERS.some((c) => c.id === value);
}
