import { Scene } from 'phaser';
import babkaDalUrl from '/src/sprites/story/kralikarna/babka-dal.jpg';
import babkaBlizUrl from '/src/sprites/story/kralikarna/babka-bliz.jpg';
import type { BorderBox } from './borders';
import { markMini } from '../progressBridge';

export function preloadHayStory (scene: Scene)
{
    scene.load.image('babka-dal', babkaDalUrl);
    scene.load.image('babka-bliz', babkaBlizUrl);
}

// How far around the hay pile (in picture pixels) still counts as "at the hay".
const HAY_REACH = 70;
const SWAP_MS = 750;

// Walking up to the hay in the rabbit hutch opens the picture of the old woman among the rabbits (far),
// and 0.75 s later the close-up. Enter / Esc / Space / a click closes it; it opens again only after the player walks away and comes back.
export class HayStory
{
    private view?: Phaser.GameObjects.Container;
    private sprite?: Phaser.GameObjects.Image;
    private timer?: Phaser.Time.TimerEvent;
    private atHay = false;

    constructor (private scene: Scene, private hayBoxes: BorderBox[], private boxContains: (box: BorderBox, x: number, y: number) => boolean) {}

    get active () { return !!this.view; }

    update (inPen: boolean, footX: number, footY: number)
    {
        if (!inPen)
        {
            this.atHay = false;
            return;
        }
        const near = this.hayBoxes.some(b => this.boxContains(
            { x: b.x - HAY_REACH, y: b.y - HAY_REACH, width: b.width + HAY_REACH * 2, height: b.height + HAY_REACH * 2 }, footX, footY));
        if (near && !this.atHay && !this.view) this.open();
        this.atHay = near;
    }

    private open ()
    {
        markMini('babka');
        const { width, height } = this.scene.scale;
        const backdrop = this.scene.add.rectangle(width / 2, height / 2, width, height, 0x000000, 0.75);
        const image = this.scene.add.image(width / 2, height / 2, 'babka-dal').setDisplaySize(width, height);
        this.view = this.scene.add.container(0, 0, [backdrop, image]).setDepth(900);
        this.sprite = image;
        backdrop.setInteractive();
        backdrop.on('pointerdown', () => this.close());
        this.timer = this.scene.time.delayedCall(SWAP_MS, () => {
            if (!this.sprite) return;
            this.sprite.setTexture('babka-bliz').setDisplaySize(width, height);
        });
    }

    close ()
    {
        if (!this.view) return;
        this.timer?.remove();
        this.timer = undefined;
        this.view.destroy();
        this.view = undefined;
        this.sprite = undefined;
    }
}
