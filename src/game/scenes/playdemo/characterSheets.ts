import { Scene } from 'phaser';
import tadeasSheetUrl from '../../../sprites/characters/tadeas.png';
import zenaSheetUrl from '../../../sprites/characters/tadeas-zena.png';
import alzakSheetUrl from '../../../sprites/characters/alzak.png';
import lukasSheetUrl from '../../../sprites/characters/lukas.png';
import mikulasSheetUrl from '../../../sprites/characters/mikulas.png';
import ondraSheetUrl from '../../../sprites/characters/ondra.png';
import prusaSheetUrl from '../../../sprites/characters/prusa.png';
import robotSheetUrl from '../../../sprites/characters/robot.png';
import stepanSheetUrl from '../../../sprites/characters/stepan.png';
import tomasSheetUrl from '../../../sprites/characters/tomas.png';
import juliSheetUrl from '../../../sprites/characters/juli.png';
import ludaSheetUrl from '../../../sprites/characters/luda.png';
import nicolSheetUrl from '../../../sprites/characters/nicol.png';
import nikolaSheetUrl from '../../../sprites/characters/nikola.png';

export type Character = 'tadeas' | 'zena' | 'alzak' | 'lukas' | 'mikulas' | 'ondra' | 'prusa' | 'robot' | 'stepan' | 'tomas' | 'juli' | 'luda' | 'nicol' | 'nikola';

export const CHARACTER_ORDER: Character[] = ['tadeas', 'zena', 'alzak', 'lukas', 'mikulas', 'ondra', 'prusa', 'robot', 'stepan', 'tomas', 'juli', 'luda', 'nicol', 'nikola'];

export const FRAME_DIMS: Record<Character, { width: number, height: number }> = {
    tadeas: { width: 456, height: 591 },
    zena: { width: 128, height: 171 },
    alzak: { width: 128, height: 171 },
    lukas: { width: 128, height: 171 },
    mikulas: { width: 128, height: 171 },
    ondra: { width: 128, height: 171 },
    prusa: { width: 128, height: 171 },
    robot: { width: 128, height: 171 },
    stepan: { width: 128, height: 171 },
    tomas: { width: 128, height: 171 },
    juli: { width: 128, height: 171 },
    luda: { width: 128, height: 171 },
    nicol: { width: 128, height: 171 },
    nikola: { width: 128, height: 171 }
};

// The actual drawn character only fills part of each frame (the rest is
// padding/shadow), and that fraction differs between the two sheets, so
// scaling by frame height alone made the girl render noticeably smaller.
// These are the measured pixel heights of the character art itself within
// a frame, used to normalize both to the same on-screen size.
export const CONTENT_HEIGHT: Record<Character, number> = {
    tadeas: 551,
    zena: 163,
    alzak: 164,
    lukas: 163,
    mikulas: 156,
    ondra: 150,
    prusa: 151,
    robot: 163,
    stepan: 156,
    tomas: 153,
    juli: 163,
    luda: 163,
    nicol: 163,
    nikola: 163
};

const SHEET_URLS: Record<Character, string> = {
    tadeas: tadeasSheetUrl,
    zena: zenaSheetUrl,
    alzak: alzakSheetUrl,
    lukas: lukasSheetUrl,
    mikulas: mikulasSheetUrl,
    ondra: ondraSheetUrl,
    prusa: prusaSheetUrl,
    robot: robotSheetUrl,
    stepan: stepanSheetUrl,
    tomas: tomasSheetUrl,
    juli: juliSheetUrl,
    luda: ludaSheetUrl,
    nicol: nicolSheetUrl,
    nikola: nikolaSheetUrl
};

// Character chosen on the selection page (?postava=...), default tadeas.
export function initialCharacter (): Character
{
    const wanted = new URLSearchParams(window.location.search).get('postava');
    return CHARACTER_ORDER.find(c => c === wanted) ?? 'tadeas';
}

export function preloadCharacterSheets (scene: Scene)
{
    for (const character of CHARACTER_ORDER)
    {
        scene.load.spritesheet(character, SHEET_URLS[character], {
            frameWidth: FRAME_DIMS[character].width,
            frameHeight: FRAME_DIMS[character].height
        });
    }
}

export function createCharacterAnimations (scene: Scene)
{
    for (const character of CHARACTER_ORDER)
    {
        scene.anims.create({ key: `${character}-walk-down`, frames: scene.anims.generateFrameNumbers(character, { start: 0, end: 3 }), frameRate: 8, repeat: -1 });
        scene.anims.create({ key: `${character}-walk-up`, frames: scene.anims.generateFrameNumbers(character, { start: 4, end: 7 }), frameRate: 8, repeat: -1 });
        scene.anims.create({ key: `${character}-walk-left`, frames: scene.anims.generateFrameNumbers(character, { start: 8, end: 11 }), frameRate: 8, repeat: -1 });
    }
}
