import { Scene } from 'phaser';
import strejdaSheetUrl from '/src/sprites/characters/strejda.png';

export const STREJDA_TEXTURE = 'strejda';
export const STREJDA_TEXTURE_URL = strejdaSheetUrl;
// Two frames side by side (standing, then waving), not the 4x4 walk grid the other characters use.
export const STREJDA_FRAME_WIDTH = 768;
export const STREJDA_FRAME_HEIGHT = 1024;
// Measured pixel height of the drawn uncle within a frame (the rest is the soft glow/padding
// baked into the sheet), used to scale him to the same on-screen height as other NPCs.
const CONTENT_HEIGHT = 629;

// Center of the maze bench area (picture pixels): the same spot the maze story's bench scene
// opens from, so the uncle stands right where the story says he is.
const STREJDA_IMAGE_X = 1540 + 160 / 2;
const STREJDA_IMAGE_Y = 53 + 150 / 2;

// Idly swaps between his two poses (standing, then a wave) rather than standing frozen.
const ANIM_KEY = 'strejda-idle';
const SWAP_MS = 2600;

// The uncle, waiting by the bench at the heart of the maze - the spot that opens the bench
// story (see mazeStory.ts) when the player walks up to him.
export class Strejda
{
    private sprite?: Phaser.GameObjects.Sprite;

    constructor (
        private scene: Scene,
        private toScreen: (x: number, y: number) => { x: number; y: number },
        private targetHeight: () => number
    ) {}

    show ()
    {
        if (this.sprite) return;
        if (!this.scene.anims.exists(ANIM_KEY))
        {
            this.scene.anims.create({
                key: ANIM_KEY,
                frames: this.scene.anims.generateFrameNumbers(STREJDA_TEXTURE, { start: 0, end: 1 }),
                frameRate: 1000 / SWAP_MS,
                repeat: -1
            });
        }
        const pos = this.toScreen(STREJDA_IMAGE_X, STREJDA_IMAGE_Y);
        const scale = this.targetHeight() / CONTENT_HEIGHT;
        this.sprite = this.scene.add.sprite(pos.x, pos.y, STREJDA_TEXTURE, 0).setScale(scale).setDepth(-1); // always behind the player (depth >= 0), above the background (-10)
        this.sprite.play(ANIM_KEY);
    }

    hide ()
    {
        this.sprite?.destroy();
        this.sprite = undefined;
    }
}
