import { Scene } from 'phaser';
import { EventBus } from '../../EventBus';
import { markMini, miniDone, playerGender } from '../progressBridge';
import { reportTask } from '../../../ai/progress';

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

interface Option { text: string; points: number; reply: string }
const OPTIONS: Option[] = [
    { text: 'Poděkuji, ale s cizím člověkem nikam nepůjdu. Zůstanu na místě a zavolám učitele.', points: 5,
      reply: 'Správně! S cizím člověkem nikam nechoď, ani když vypadá mile a nabízí pomoc. Zůstat na místě a zavolat někoho, koho znáš (učitele, rodiče), je nejbezpečnější.' },
    { text: 'Zeptám se, kdo je, a půjdu za ním, ale budu se držet kousek od něj.', points: 2,
      reply: 'Jen částečně. Opatrnost je dobře, ale s cizím člověkem bys z místa odcházet neměl(a) vůbec. Nejdřív zavolej někoho, koho znáš.' },
    { text: 'Jasně, půjdu s ním. Zkratka k altánku mi přijde skvělá.', points: 0,
      reply: 'To není dobrý nápad. Cizí člověk může mít špatné úmysly, i když se tváří přátelsky. S nikým cizím nikam nechoď a vyhledej pomoc u někoho, koho znáš.' }
];

// Section "labyrint": an intro dialog of the player when entering the maze, and at the bench the uncle appears
// (pictures strejda1 - 2 - 3 - 2, one every 0.75 s) followed by his dialog window.
export class MazeStory
{
    private view?: Phaser.GameObjects.Container;
    private sprite?: Phaser.GameObjects.Image;
    private timer?: Phaser.Time.TimerEvent;
    // 'intro' = the player's opening dialog, 'seq' = pictures running, 'talk' = the uncle's dialog
    private step: 'idle' | 'intro' | 'seq' | 'talk' | 'choose' | 'result' = 'idle';
    private order: Option[] = [];
    private atBench = false;

    constructor (private scene: Scene, _label: () => string, _characterId: () => string)
    {
        const onChoice = (i: number) => this.choose(i);
        EventBus.on('story-dialog-choice', onChoice);
        scene.events.once('shutdown', () => EventBus.off('story-dialog-choice', onChoice));
    }

    get active () { return this.step !== 'idle'; }

    // Entering the maze: the player says where they are (until the bench scene has happened).
    intro ()
    {
        if (miniDone('lavicka') || this.step !== 'idle') return;
        this.step = 'intro';
        EventBus.emit('story-dialog-state', { open: true, speaker: 'Vypravěč', text: INTRO(), narrator: 1 });
    }

    update (inMaze: boolean, inBench: boolean)
    {
        if (!inMaze) { this.atBench = false; return; }
        if (inBench && !this.atBench && this.step === 'idle') this.startSequence();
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
        else if (this.step === 'talk') this.showChoices();
        else if (this.step === 'result')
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

    // The player picks one of three answers (in random order); the points go to the teacher's overview.
    private showChoices ()
    {
        this.step = 'choose';
        this.order = [...OPTIONS].sort(() => Math.random() - 0.5);
        EventBus.emit('story-dialog-state', { open: true, speaker: 'Strejda', text: UNCLE_LINE(), choices: this.order.map(o => o.text) });
    }

    private choose (i: number)
    {
        const option = this.order[i];
        if (this.step !== 'choose' || !option) return;
        this.step = 'result';
        reportTask('labyrint', option.points, 5, `Odpověď u strejdy v labyrintu: ${option.text}`);
        EventBus.emit('story-dialog-state', { open: true, speaker: 'Vypravěč', text: option.reply, narrator: 1, score: option.points });
    }
}
