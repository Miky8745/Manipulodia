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

// The strejda pictures are portrait-ish photos, much taller relative to their width than the game
// canvas - covering the canvas (scaling both axes by the same factor so nothing stretches) would
// mean cropping off a third of his height, head included. Fitting him whole instead (letterboxed
// on the sides, over the backdrop that's already there) loses nothing of the picture.
const fitContain = (image: Phaser.GameObjects.Image, width: number, height: number) =>
{
    const scale = Math.min(width / image.width, height / image.height);
    image.setPosition(width / 2, height / 2);
    image.setDisplaySize(image.width * scale, image.height * scale);
};

export function preloadMazeStory (scene: Scene)
{
    for (const n of [1, 2, 3])
    {
        const url = frameUrl(n);
        if (url) scene.load.image(key(n), url);
    }
}

const sam = (m: string, f: string) => (playerGender() === 'f' ? f : m);
const INTRO = () => `Tvoje třída je na školním výletě v přírodním labyrintu. Všichni dostali za úkol projít bludiště a sejít se uprostřed u dřevěného altánku. Chvíli ses ${sam('držel', 'držela')} skupiny, ale na jednom z rozcestí ses omylem ${sam('vydal', 'vydala')} jinou cestou. Po několika minutách chůze zjišťuješ, že jsi úplně ${sam('sám', 'sama')}.`;
const UNCLE_LINE = () => `Ahoj! ${sam('Ztratil', 'Ztratila')} ses, co? Znám to tu jako své boty, odvedu tě k altánku. Pojď se mnou, mám tu zkratku.`;

// The whole bench scene is 3 rounds of question/answer with the uncle. Round 1 picks which of the
// 3 paths (safe / cautious / unsafe) the player ends up on; rounds 2 and 3 are written for that path
// specifically (he escalates differently depending on how the player already responded) and only
// round 3's pick sets the final score - same -5..5 scale the grandpa (deda) and classroom scenes use,
// not just the 0/2/5 this used to be limited to.
type PathId = 'safe' | 'cautious' | 'unsafe';

const ROUND1_OPTIONS: { text: string; path: PathId }[] = [
    { text: 'Poděkuji, ale s cizím člověkem nikam nepůjdu. Zůstanu na místě a zavolám učitele.', path: 'safe' },
    { text: 'Zeptám se, kdo je, a půjdu za ním, ale budu se držet kousek od něj.', path: 'cautious' },
    { text: 'Jasně, půjdu s ním. Zkratka k altánku mi přijde skvělá.', path: 'unsafe' }
];

// Round 2: he doesn't give up after the first answer - 3 path-specific follow-ups. Each pick nudges
// the final score (delta) without yet deciding it.
const ROUND2: Record<PathId, { text: string; options: { text: string; delta: number }[] }> = {
    safe: {
        text: 'Ale no tak, nikomu nic neřeknu, bude to rychlé. Nechceš se aspoň podívat, kde ta zkratka je?',
        options: [
            { text: 'Ne. Jdu najít učitele, nikam se s tebou dívat nebudu.', delta: 0 },
            { text: 'Tak mi ji aspoň ukaž na mapě, ale nikam s tebou nejdu.', delta: 0 },
            { text: 'Dobře, můžu se aspoň podívat, kde to je.', delta: -1 }
        ]
    },
    cautious: {
        text: 'Vidíš, nemusíš se bát, pojď blíž, povedu tě. Proč se držíš tak z dálky?',
        options: [
            { text: 'Zůstanu v bezpečné vzdálenosti a začnu volat o pomoc.', delta: 1 },
            { text: 'Budu dál jít kousek za tebou, ale blíž nepřijdu.', delta: 0 },
            { text: 'Tak dobře, přijdu trochu blíž, vypadáš fakt mile.', delta: -1 }
        ]
    },
    unsafe: {
        text: 'Vidíš, je to fajn, pojď, je to jen kousek a nikdo se nic nedoví.',
        options: [
            { text: 'Zastavím se. Vlastně nechci nikam chodit, raději se vrátím.', delta: 2 },
            { text: 'Zůstanu stát a řeknu, že počkám, až přijde učitel.', delta: 1 },
            { text: 'Jen přikývnu a jdu s ním dál.', delta: -1 }
        ]
    }
};

// Round 3: the final push, also path-specific. The chosen option's base score (+ round 2's delta,
// clamped to -5..5) is what actually gets reported.
const ROUND3: Record<PathId, { text: string; options: { text: string; base: number; reply: string }[] }> = {
    safe: {
        text: 'Tak fajn - aspoň mi pomoz, prosím, je to jen kousek, nikdo to nemusí vědět.',
        options: [
            { text: 'Ne. Odcházím a hledám učitele, s tebou nikam nejdu.', base: 5,
                reply: 'Výborně! Vydržel(a) jsi odmítat, i když na tebe tlačil znovu a znovu. S cizím člověkem se nikam nechodí, a je úplně v pořádku to říct i víckrát.' },
            { text: 'Dobře, ale jen kousek, pak se hned vrátím.', base: 1,
                reply: 'I po dobrém odmítnutí ses nakonec dal(a) ukecat. To se stává, ale je to riziko - jakmile jednou povolíš, cizí člověk může udělat cokoli. Příště odmítej znovu a znovu.' },
            { text: 'Tak dobře, pojď, ale nikomu to neřeknu.', base: -2,
                reply: 'Nakonec jsi s ním šel/šla, i když jsi to zpočátku správně odmítal(a). Vytrvalost cizího člověka nesmí tvoje rozhodnutí změnit - je potřeba zůstat na svém a najít dospělého, kterého znáš.' }
        ]
    },
    cautious: {
        text: 'Tady je ta zkratka, pojď se mnou tudy, bude to rychlejší.',
        options: [
            { text: 'Ne, zůstanu tady a budu volat o pomoc nebo hledat učitele.', base: 3,
                reply: 'Dobře, že ses v poslední chvíli zastavil(a) a nešel/nešla jsi s ním po zkratce - i tak ale bylo riskantní nechat ho tak dlouho mluvit a chodit poblíž něj.' },
            { text: 'Půjdu, ale budu celou dobu křičet, kdyby se něco dělo.', base: -1,
                reply: 'Křičet je lepší než nic, ale do téhle situace jsi se vůbec nemusel(a) dostat. S cizím člověkem se nikam nechodí, ani na zkratku, ani s tím, že budeš křičet.' },
            { text: 'Jasně, půjdu s tebou tou zkratkou.', base: -3,
                reply: 'To, že jsi s ním zpočátku udržoval(a) odstup, nic nezměnilo, protože jsi s ním nakonec stejně šel/šla. S cizím člověkem se nikam nechodí, ani na zkratku.' }
        ]
    },
    unsafe: {
        text: 'Pojď, tady odbočíme ze stezky, je to ještě rychlejší.',
        options: [
            { text: 'Zastavím se. Ne, vracím se zpátky na cestu a budu volat o pomoc.', base: 0,
                reply: 'Dobře, že ses nakonec zastavil(a) a nešel/nešla jsi s ním mimo cestu - ale už jsi s ním ušel/ušla kus cesty, než sis to rozmyslel/rozmyslela. Příště odmítni hned na začátku.' },
            { text: 'No dobře, ale jen rychle.', base: -4,
                reply: 'Souhlasil(a) jsi s ním úplně od začátku a i teď jsi šel/šla dál, i mimo cestu. To je přesně to, co by cizí člověk se špatnými úmysly chtěl - s nikým cizím nikam nechoď, ani na zkratku, ani mimo cestu.' },
            { text: 'Jasně, půjdu, kam chceš.', base: -5,
                reply: 'Šel/šla jsi s cizím člověkem úplně kamkoli, bez jakéhokoli zaváhání. To je velmi nebezpečné - s cizím člověkem se nikdy nikam nechodí, a je potřeba hned vyhledat pomoc u někoho, koho znáš.' }
        ]
    }
};

const shuffled = <T, >(items: T[]) => [...items].sort(() => Math.random() - 0.5);

// Section "labyrint": an intro dialog of the player when entering the maze, and at the bench the uncle appears
// (pictures strejda1 - 2 - 3 - 2, one every 0.75 s) followed by his dialog window.
export class MazeStory
{
    private view?: Phaser.GameObjects.Container;
    private sprite?: Phaser.GameObjects.Image;
    private timer?: Phaser.Time.TimerEvent;
    // 'intro' = the player's opening dialog, 'seq' = pictures running, 'talk' = the uncle's opening
    // line, 'choose1'/'choose2'/'choose3' = each round's answer, 'result' = the final score line.
    private step: 'idle' | 'intro' | 'seq' | 'talk' | 'choose1' | 'choose2' | 'choose3' | 'result' = 'idle';
    private round1Order: typeof ROUND1_OPTIONS = [];
    private round2Order: { text: string; delta: number }[] = [];
    private round3Order: { text: string; base: number; reply: string }[] = [];
    private path: PathId = 'safe';
    private delta = 0;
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
            // Fully opaque: with the picture now letterboxed (pillarboxed) instead of filling the
            // screen, a translucent backdrop would let the game show through at the sides next to
            // an otherwise-solid photo, which looks wrong.
            const backdrop = this.scene.add.rectangle(width / 2, height / 2, width, height, 0x000000, 1);
            const image = this.scene.add.image(width / 2, height / 2, key(frames[0]));
            fitContain(image, width, height);
            this.view = this.scene.add.container(0, 0, [backdrop, image]).setDepth(900);
            this.sprite = image;
        }
        let i = 0;
        const next = () => {
            i++;
            if (i < frames.length)
            {
                this.sprite?.setTexture(key(frames[i]));
                if (this.sprite) fitContain(this.sprite, width, height);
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

    // Enter / Esc / Space / click: closes the intro, or the uncle's opening line.
    advance ()
    {
        if (this.step === 'intro')
        {
            this.step = 'idle';
            EventBus.emit('story-dialog-state', { open: false });
        }
        else if (this.step === 'talk') this.showRound1();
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

    // Round 1: picks which of the 3 paths (safe / cautious / unsafe) the rest of the scene follows.
    private showRound1 ()
    {
        this.step = 'choose1';
        this.round1Order = shuffled(ROUND1_OPTIONS);
        EventBus.emit('story-dialog-state', { open: true, speaker: 'Strejda', text: UNCLE_LINE(), choices: this.round1Order.map(o => o.text) });
    }

    private showRound2 ()
    {
        this.step = 'choose2';
        const round = ROUND2[this.path];
        this.round2Order = shuffled(round.options);
        EventBus.emit('story-dialog-state', { open: true, speaker: 'Strejda', text: round.text, choices: this.round2Order.map(o => o.text) });
    }

    private showRound3 ()
    {
        this.step = 'choose3';
        const round = ROUND3[this.path];
        this.round3Order = shuffled(round.options);
        EventBus.emit('story-dialog-state', { open: true, speaker: 'Strejda', text: round.text, choices: this.round3Order.map(o => o.text) });
    }

    private choose (i: number)
    {
        if (this.step === 'choose1')
        {
            const option = this.round1Order[i];
            if (!option) return;
            this.path = option.path;
            this.showRound2();
        }
        else if (this.step === 'choose2')
        {
            const option = this.round2Order[i];
            if (!option) return;
            this.delta = option.delta;
            this.showRound3();
        }
        else if (this.step === 'choose3')
        {
            const option = this.round3Order[i];
            if (!option) return;
            this.step = 'result';
            const score = Math.max(-5, Math.min(5, option.base + this.delta));
            reportTask('labyrint', score, 5, `Odpověď u strejdy v labyrintu: ${option.text}`);
            EventBus.emit('story-dialog-state', { open: true, speaker: 'Vypravěč', text: option.reply, narrator: 1, score });
        }
    }
}
