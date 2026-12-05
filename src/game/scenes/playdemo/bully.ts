import { Scene } from 'phaser';
import bullySheetUrl from '/src/sprites/characters/bully.png';

export const BULLY_TEXTURE = 'bully';
export const BULLY_TEXTURE_URL = bullySheetUrl;
// Same 4x4 walk-sheet layout as the playable characters (characterSheets.ts), but only the
// front-facing idle frame (0) is ever shown - he just stands there, he doesn't walk.
export const BULLY_FRAME_WIDTH = 256;
export const BULLY_FRAME_HEIGHT = 384;
// Measured pixel height of the drawn boy within a frame (the rest is the soft glow/padding baked into the sheet).
const CONTENT_HEIGHT = 323;

// Centre of the class_flower zone (picture pixels, see borders.ts's classFlower / class_flower.txt):
// the same spot that opens the classroom story (storySequence.ts's classFlowerZones), so the bully
// stands right where the story says Pepa is being cornered.
const BULLY_IMAGE_X = 920 + 277 / 2;
const BULLY_IMAGE_Y = 395 + 214 / 2;

// The bully, standing over Pepa's desk - the spot that opens the classroom extortion story when the player walks up.
export class Bully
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
        const pos = this.toScreen(BULLY_IMAGE_X, BULLY_IMAGE_Y);
        const scale = this.targetHeight() / CONTENT_HEIGHT;
        this.sprite = this.scene.add.sprite(pos.x, pos.y, BULLY_TEXTURE, 0).setScale(scale).setDepth(pos.y / 1000);
    }

    hide ()
    {
        this.sprite?.destroy();
        this.sprite = undefined;
    }
}
