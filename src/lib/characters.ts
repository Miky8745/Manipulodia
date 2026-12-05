import tadeasSheetUrl from '../sprites/characters/tadeas.png';
import zenaSheetUrl from '../sprites/characters/tadeas-zena.png';
import alzakSheetUrl from '../sprites/characters/alzak.png';
import lukasSheetUrl from '../sprites/characters/lukas.png';
import mikulasSheetUrl from '../sprites/characters/mikulas.png';
import ondraSheetUrl from '../sprites/characters/ondra.png';
import prusaSheetUrl from '../sprites/characters/prusa.png';
import robotSheetUrl from '../sprites/characters/robot.png';
import stepanSheetUrl from '../sprites/characters/stepan.png';
import tomasSheetUrl from '../sprites/characters/tomas.png';
import juliSheetUrl from '../sprites/characters/juli.png';
import ludaSheetUrl from '../sprites/characters/luda.png';
import nicolSheetUrl from '../sprites/characters/nicol.png';
import nikolaSheetUrl from '../sprites/characters/nikola.png';

export type CharacterId = 'tadeas' | 'zena' | 'alzak' | 'lukas' | 'mikulas' | 'ondra' | 'prusa' | 'robot' | 'stepan' | 'tomas' | 'juli' | 'luda' | 'nicol' | 'nikola';

export interface CharacterInfo
{
    id: CharacterId;
    label: string;
    // Grammatical gender used when the AI writes about or to this avatar (Czech -l/-la, -ý/-á endings).
    gender: 'm' | 'f';
    // All sheets are 4x4 grids; frame 0 (top-left) is the front-facing idle pose.
    sheetUrl: string;
    // Frame width / height, used for the preview card aspect ratio.
    aspect: number;
}

export const CHARACTERS: CharacterInfo[] = [
    { id: 'tadeas', label: 'Tadeáš', gender: 'm', sheetUrl: tadeasSheetUrl, aspect: 456 / 591 },
    { id: 'nikola', label: 'Nikola', gender: 'f', sheetUrl: nikolaSheetUrl, aspect: 128 / 171 },
    { id: 'mikulas', label: 'Mikuláš', gender: 'm', sheetUrl: mikulasSheetUrl, aspect: 128 / 171 },
    { id: 'nicol', label: 'Nicol', gender: 'f', sheetUrl: nicolSheetUrl, aspect: 128 / 171 },
    { id: 'juli', label: 'Juli', gender: 'f', sheetUrl: juliSheetUrl, aspect: 128 / 171 },
    { id: 'luda', label: 'Luďa', gender: 'm', sheetUrl: ludaSheetUrl, aspect: 128 / 171 },
    { id: 'alzak', label: 'Alzak', gender: 'm', sheetUrl: alzakSheetUrl, aspect: 128 / 171 },
    { id: 'zena', label: 'Zuzka', gender: 'f', sheetUrl: zenaSheetUrl, aspect: 128 / 171 },
    { id: 'lukas', label: 'Lukáš', gender: 'm', sheetUrl: lukasSheetUrl, aspect: 128 / 171 },
    { id: 'ondra', label: 'Ondra', gender: 'm', sheetUrl: ondraSheetUrl, aspect: 128 / 171 },
    { id: 'prusa', label: 'Průša', gender: 'm', sheetUrl: prusaSheetUrl, aspect: 128 / 171 },
    { id: 'robot', label: 'Robot', gender: 'm', sheetUrl: robotSheetUrl, aspect: 128 / 171 },
    { id: 'stepan', label: 'Štěpán', gender: 'm', sheetUrl: stepanSheetUrl, aspect: 128 / 171 },
    { id: 'tomas', label: 'Tomáš', gender: 'm', sheetUrl: tomasSheetUrl, aspect: 128 / 171 }
];

export function isCharacterId (value: string | null): value is CharacterId
{
    return CHARACTERS.some((c) => c.id === value);
}
