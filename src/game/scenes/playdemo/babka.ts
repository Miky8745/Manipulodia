import { Scene } from 'phaser';
import babkaSheetUrl from '/src/sprites/characters/babka.png';

export const BABKA_TEXTURE = 'babka';
export const BABKA_TEXTURE_URL = babkaSheetUrl;
// Two frames side by side (front-facing poses), not the 4x4 walk grid the other characters use.
export const BABKA_FRAME_WIDTH = 768;
export const BABKA_FRAME_HEIGHT = 1024;
// Measured pixel height of the drawn granny within a frame (the rest is the soft glow/padding
// baked into the sheet), used to scale her to the same on-screen height as other NPCs.
const CONTENT_HEIGHT = 802;

// Center of the hay pile in the pen picture (picture pixels): the same spot the hay story
// opens from, so granny stands right where the story says she is.
const BABKA_IMAGE_X = 1020 + 680 / 2;
const BABKA_IMAGE_Y = 320 + 540 / 2;

// Idly swaps between her two poses (a subtle "shift her weight" sway) rather than standing frozen.
const ANIM_KEY = 'babka-idle';
const SWAP_MS = 2600;

// Granny, standing among the hay bales in the rabbit hutch, cuddling the white rabbit - the
// spot that opens the hay story (see hayStory.ts) when the player walks up to her.
export class Babka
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
                frames: this.scene.anims.generateFrameNumbers(BABKA_TEXTURE, { start: 0, end: 1 }),
                frameRate: 1000 / SWAP_MS,
                repeat: -1
            });
        }
        const pos = this.toScreen(BABKA_IMAGE_X, BABKA_IMAGE_Y);
        const scale = this.targetHeight() / CONTENT_HEIGHT;
        this.sprite = this.scene.add.sprite(pos.x, pos.y, BABKA_TEXTURE, 0).setScale(scale).setDepth(pos.y / 1000);
        this.sprite.play(ANIM_KEY);
    }

    hide ()
    {
        this.sprite?.destroy();
        this.sprite = undefined;
    }
}
