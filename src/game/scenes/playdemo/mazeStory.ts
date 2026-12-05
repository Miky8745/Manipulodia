import { Scene } from 'phaser';
import { EventBus } from '../../EventBus';
import { markMini, miniDone, playerGender } from '../progressBridge';

// Pictures of the uncle ("strejda") met at the bench in the maze: put strejda1.jpg / strejda-1.jpg, 2 and 3 into
// src/sprites/story/labyrint/ (png / jpeg work too). Missing pictures are simply skipped.
const urls = import.meta.glob('/src/sprites/story/labyrint/strejda*.{jpg,jpeg,png}', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
const frameUrl = (n: number) => Object.entries(urls).find(([file]) => new RegExp(`strejda[-_ ]?${n}\\.`, 'i').test(file))?.[1];
const key = (n: number) => `strejda-${n}`;
const SEQUENCE = [1, 2, 3, 2];
const FRAME_MS = 750;

export function preloadMazeStory (scene: Scene)
{
    for (const n of [1, 2, 3])
    {
        const url = frameUrl(n);
        if (url) scene.load.image(key(n), url);
    }
}

const sam = (m: string, f: string) => (playerGender() === 'f' ? f : m);
const INTRO = () => `Jsem na školním výletě v přírodním labyrintu. Společně s kamarády jsme dostali za úkol projít bludiště a sejít se uprostřed u dřevěného altánku. Chvíli se držím skupiny, ale při jednom z rozcestí se omylem vydám jinou cestou. Po několika minutách chůze zjišťuji, že jsem úplně ${sam('sám', 'sama')}.`;
const UNCLE_LINE = () => `Ahoj! ${sam('Ztratil', 'Ztratila')} ses, co? Znám to tu jako své boty, odvedu tě k altánku. Pojď se mnou, mám tu zkratku.`;

// Section "labyrint": an intro dialog of the player when entering the maze, and at the bench the uncle appears
// (pictures strejda1 - 2 - 3 - 2, one every 0.75 s) followed by his dialog window.
export class MazeStory
{
    private view?: Phaser.GameObjects.Container;
    private sprite?: Phaser.GameObjects.Image;
    private timer?: Phaser.Time.TimerEvent;
    // 'intro' = the player's opening dialog, 'seq' = pictures running, 'talk' = the uncle's dialog
    private step: 'idle' | 'intro' | 'seq' | 'talk' = 'idle';
    private atBench = false;

    constructor (private scene: Scene, private label: () => string, private characterId: () => string) {}

    get active () { return this.step !== 'idle'; }

    // Entering the maze: the player says where they are (until the bench scene has happened).
    intro ()
    {
        if (miniDone('lavicka') || this.step !== 'idle') return;
        this.step = 'intro';
        EventBus.emit('story-dialog-state', { open: true, speaker: this.label(), text: INTRO(), character: this.characterId() });
    }

    update (inMaze: boolean, inBench: boolean)
    {
        if (!inMaze) { this.atBench = false; return; }
        if (inBench && !this.atBench && this.step === 'idle' && !miniDone('lavicka')) this.startSequence();
        this.atBench = inBench;
    }

    private startSequence ()
    {
        const frames = SEQUENCE.filter(n => this.scene.textures.exists(key(n)));
        this.step = 'seq';
        const { width, height } = this.scene.scale;
        if (frames.length)
        {
            const backdrop = this.scene.add.rectangle(width / 2, height / 2, width, height, 0x000000, 0.75);
            const image = this.scene.add.image(width / 2, height / 2, key(frames[0])).setDisplaySize(width, height);
            this.view = this.scene.add.container(0, 0, [backdrop, image]).setDepth(900);
            this.sprite = image;
        }
        let i = 0;
        const next = () => {
            i++;
            if (i < frames.length)
            {
                this.sprite?.setTexture(key(frames[i])).setDisplaySize(width, height);
                this.timer = this.scene.time.delayedCall(FRAME_MS, next);
            }
            else this.talk();
        };
        this.timer = this.scene.time.delayedCall(FRAME_MS, next);
    }

    private talk ()
    {
        this.step = 'talk';
        EventBus.emit('story-dialog-state', { open: true, speaker: 'Strejda', text: UNCLE_LINE() });
    }

    // Enter / Esc / Space / click: closes the intro, or the uncle's dialog.
    advance ()
    {
        if (this.step === 'intro')
        {
            this.step = 'idle';
            EventBus.emit('story-dialog-state', { open: false });
        }
        else if (this.step === 'talk')
        {
            this.timer?.remove();
            this.view?.destroy();
            this.view = undefined;
            this.sprite = undefined;
            this.step = 'idle';
            markMini('lavicka');
            EventBus.emit('story-dialog-state', { open: false });
        }
    }
}
