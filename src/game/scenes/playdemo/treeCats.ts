import { Scene } from 'phaser';

// The tree house is full of cats: on the cushions, the rug, the desk, the chest and the shelf. Every cat is a two-frame
// sheet (frame 1 = blink + tail flick, or a lifted back for the sleepers), drawn pre-scaled so it shows at 1:1.
const urls = import.meta.glob('/src/sprites/cats/*.png', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
const files = Object.keys(urls).sort();
const KEY = (i: number) => `tree-cat-${i}`;
export const CAT_FRAME_WIDTH = 72;
export const CAT_FRAME_HEIGHT = 54;

// Pose of each sheet, in file order (cat-00 ... cat-19).
const POSES = ['loaf', 'sit', 'sleep', 'stretch', 'loaf', 'sleep', 'sit', 'loaf', 'sleep', 'stretch',
    'sit', 'loaf', 'sleep', 'sit', 'stretch', 'loaf', 'sit', 'sleep', 'loaf', 'stretch'];

// [x, feet y (pixels of the tree house picture), sheet, mirrored]
const SPAWNS: [number, number, number, boolean][] = [
    [580, 500, 2, false], [505, 640, 18, true], [595, 745, 6, false], [395, 632, 5, true], [545, 548, 1, true],
    [690, 612, 8, false], [790, 645, 14, true], [770, 556, 4, false], [850, 602, 10, true],
    [760, 338, 16, false], [905, 338, 11, true], [795, 432, 12, false], [1108, 592, 17, true],
    [1000, 522, 9, false], [960, 692, 15, true], [1040, 702, 13, false], [880, 748, 7, true], [700, 736, 3, false], [1052, 312, 19, true]
];

export function preloadTreeCats (scene: Scene)
{
    files.forEach((file, i) => scene.load.spritesheet(KEY(i), urls[file], { frameWidth: CAT_FRAME_WIDTH, frameHeight: CAT_FRAME_HEIGHT }));
}

export class TreeCats
{
    private cats: Phaser.GameObjects.Sprite[] = [];
    private timers: Phaser.Time.TimerEvent[] = [];

    constructor (private scene: Scene, private toScreen: (x: number, y: number) => { x: number; y: number }) {}

    show ()
    {
        if (this.cats.length) return;
        SPAWNS.forEach(([x, y, sheet, flip]) => {
            const pos = this.toScreen(x, y);
            const cat = this.scene.add.sprite(pos.x, pos.y, KEY(sheet), 0).setOrigin(0.5, 1).setFlipX(flip).setDepth(-1 + pos.y / 1000000);   // always behind the characters (player, mum), above the background; cats sort among themselves
            this.cats.push(cat);
            this.animate(cat, POSES[sheet] === 'sleep');
        });
    }

    hide ()
    {
        this.timers.forEach(t => t.remove());
        this.timers = [];
        this.cats.forEach(c => c.destroy());
        this.cats = [];
    }

    // Sleepers breathe slowly; the others blink and flick their tails now and then.
    private animate (cat: Phaser.GameObjects.Sprite, sleeper: boolean)
    {
        const tick = () => {
            if (!cat.active) return;
            if (sleeper) { const up = !cat.getData('up'); cat.setData('up', up); cat.setFrame(up ? 1 : 0); }
            else
            {
                cat.setFrame(1);
                this.timers.push(this.scene.time.delayedCall(170, () => { if (cat.active) cat.setFrame(0); }));
            }
            schedule();
        };
        const schedule = () => {
            const wait = sleeper ? 1100 + Math.random() * 900 : 1800 + Math.random() * 4200;
            this.timers.push(this.scene.time.delayedCall(wait, tick));
        };
        this.timers.push(this.scene.time.delayedCall(Math.random() * 2500, tick));
    }
}
