import { Scene } from 'phaser';

// The rabbits sit in the hutch picture itself, so each one is cut out (soft-edged) and laid back over the same spot:
// at rest it is invisible, but it can breathe, sniff and sway its ears without a duplicate rabbit showing underneath.
const urls = import.meta.glob('/src/sprites/rabbits/*.png', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
const files = Object.keys(urls).sort();
const KEY = (i: number) => `pen-rabbit-${i}`;

// Top-left corner and size of each cut-out in picture pixels (same boxes the PNGs were cut from).
const BOXES: [number, number, number, number][] = [[690, 530, 170, 185], [960, 685, 165, 180], [435, 775, 210, 195], [1590, 965, 165, 185]];

export function preloadPenRabbits (scene: Scene)
{
    files.forEach((file, i) => scene.load.image(KEY(i), urls[file]));
}

export class PenRabbits
{
    private sprites: Phaser.GameObjects.Image[] = [];
    private tweens: Phaser.Tweens.Tween[] = [];

    constructor (
        private scene: Scene,
        private toScreen: (x: number, y: number) => { x: number; y: number },
        private getScale: () => number
    ) {}

    show ()
    {
        if (this.sprites.length) return;
        const scale = this.getScale();
        BOXES.forEach(([x, y, w, h], i) => {
            const pos = this.toScreen(x + w / 2, y + h);
            const sprite = this.scene.add.image(pos.x, pos.y, KEY(i)).setOrigin(0.5, 1).setScale(scale).setDepth(-5);
            this.sprites.push(sprite);
            // Breathing: the chest rises a little (each rabbit at its own pace and phase).
            this.tweens.push(this.scene.tweens.add({
                targets: sprite,
                scaleY: scale * 1.035,
                scaleX: scale * 0.99,
                duration: 900 + i * 170,
                delay: i * 300,
                yoyo: true,
                repeat: -1,
                ease: 'Sine.easeInOut'
            }));
            // Sniffing / ear twitch: a small tilt now and then.
            this.tweens.push(this.scene.tweens.add({
                targets: sprite,
                angle: i % 2 ? 1.6 : -1.6,
                duration: 160,
                yoyo: true,
                repeat: 2,
                repeatDelay: 60,
                delay: 1500 + i * 700,
                loop: -1,
                loopDelay: 2600 + i * 900
            }));
        });
    }

    hide ()
    {
        this.tweens.forEach(t => t.remove());
        this.tweens = [];
        this.sprites.forEach(s => s.destroy());
        this.sprites = [];
    }
}
