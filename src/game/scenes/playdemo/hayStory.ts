import { Scene } from 'phaser';
import babkaDalUrl from '/src/sprites/story/kralikarna/babka-dal.jpg';
import babkaBlizUrl from '/src/sprites/story/kralikarna/babka-bliz.jpg';
import { EventBus } from '../../EventBus';
import type { BorderBox } from './borders';
import { markMini, playerGender, reportTask } from '../progressBridge';

export function preloadHayStory (scene: Scene)
{
    scene.load.image('babka-dal', babkaDalUrl);
    scene.load.image('babka-bliz', babkaBlizUrl);
}

// How far around the hay pile (in picture pixels) still counts as "at the hay".
const HAY_REACH = 70;
const SWAP_MS = 750;

const sam = (m: string, f: string) => (playerGender() === 'f' ? f : m);
const NARRATOR_LINE = () => `Jak se blížíš k výběhu, vidíš babičku obklopenou hromadou králíků, se kterými si celou dobu povídá - "tak pojď, ty můj zlatý, neboj se, copak se děje" - jako by jí všichni rozuměli. V koutku výběhu si všimneš malého bílého králíka, který se trochu schovává.`;
const PLAYER_LINE = () => `Babi, já bych ho chtěl${sam('', 'a')} jen pochovat. Vždyť je tak maličký.`;
const GRANNY_LINE = 'Já vím, zlatíčko, ale dneska raději ne. Je trochu vystrašený.';

// Round 1 picks which of 3 paths the player takes with granny: respecting her "no", politely
// pushing back, or straight-up pressuring her into it.
type PathId = 'respectful' | 'pushy' | 'manipulative';

const ROUND1_OPTIONS: { text: string; path: PathId }[] = [
    { text: 'Dobře, babi, rozumím. Počkám, až bude klidnější.', path: 'respectful' },
    { text: 'Prosím, jen chviličku, slibuju, že budu úplně tichý/tichá.', path: 'pushy' },
    { text: 'Ale no tak, vždyť je to jen králík, nic se mu nestane!', path: 'manipulative' }
];

// Round 2: granny reacts to that path and the player pushes (or doesn't) a bit further - each pick
// nudges the final score (delta) without yet deciding it.
const ROUND2: Record<PathId, { text: string; options: { text: string; delta: number }[] }> = {
    respectful: {
        text: 'To je od tebe hezké, že to chápeš. Víš co, zkus si pohrát s tím hnědým, ten je mnohem klidnější.',
        options: [
            { text: 'Dobře, zkusím si pohrát s tím hnědým.', delta: 2 },
            { text: 'Děkuju, ale stejně bych chtěl/a hlavně toho bílého.', delta: 0 },
            { text: 'Ne, já chci jen toho bílého, žádný jiný mě nezajímá.', delta: -1 }
        ]
    },
    pushy: {
        text: 'No... možná jen na chviličku by nemohlo vadit, ale bojím se, že uteče.',
        options: [
            { text: 'Máš pravdu, raději na něj nebudu tlačit.', delta: 1 },
            { text: 'Budu na něj fakt opatrný/opatrná, slibuju.', delta: 0 },
            { text: 'Prosím, prosím, prosím, vždyť je to jen minutka!', delta: -1 }
        ]
    },
    manipulative: {
        text: 'Hmm... Nerada bych tě zklamala, ale pořád mám obavy.',
        options: [
            { text: 'Máš pravdu, promiň, že na tebe takhle tlačím.', delta: 2 },
            { text: 'Ale všichni ostatní si se svými králíky hrají, proč já ne?', delta: -1 },
            { text: 'Ty mě vůbec nemáš rád(a), jinak bys mi to dovolila!', delta: -2 }
        ]
    }
};

// Round 3: granny's final line, also path-specific. The chosen option's base score (+ round 2's
// delta, clamped to -5..5) is what decides the outcome - same scale as the other story scenes.
const ROUND3: Record<PathId, { text: string; options: { text: string; base: number; reply: string }[] }> = {
    respectful: {
        text: 'Tak dobře - víš co, pojď, pod dohledem si toho bílého pohladit můžeš, ale jen chvilku a opatrně.',
        options: [
            { text: 'Děkuju, babi! Budu opatrný/opatrná a nebudu na něj tlačit.', base: 5,
                reply: 'Výborně! Respektoval(a) jsi babiččino rozhodnutí a nesnažil(a) ses ji přesvědčit k něčemu, s čím se necítila dobře. Takhle se o souhlas žádá správně.' },
            { text: 'Jasně, a mohl/a bych si pak pohrát i s dalšími?', base: 2,
                reply: 'Nakonec jsi od babičky dostal(a), co jsi chtěl/a, aniž bys na ni musel(a) tlačit - to je dobře. Jen pozor, aby z toho nebylo "když mi to jednou vyšlo, zkusím toho chtít víc".' },
            { text: 'Konečně! Vidíš, že to nebylo tak těžké.', base: -1,
                reply: 'I když jsi nakonec dostal(a), co jsi chtěl/a slušně, tahle poslední věta babičce dává najevo, že její obavy nebyly důležité. I přijaté "ano" si nezaslouží poznámku, že se zbytečně bránila.' }
        ]
    },
    pushy: {
        text: 'No tak dobře... jen na chviličku a pod mým dohledem.',
        options: [
            { text: 'Děkuju, budu opatrný/opatrná a hned ho pak vrátím.', base: 1,
                reply: 'Babička ti to dovolila hlavně proto, že jsi na ni dál a dál prosil(a), dokud nezačala pochybovat o svém rozhodnutí. I když ses nakonec chovala slušně, přesvědčování někoho, kdo už řekl ne, nebylo fér.' },
            { text: 'Výborně, vidíš, že stálo za to prosit dál!', base: -3,
                reply: 'Babička nakonec povolila jen proto, že jsi ji opakovaným prošením donutil(a) pochybovat o vlastním rozhodnutí. Takhle se k souhlasu nedochází - "ne" by měl zůstat "ne".' },
            { text: 'A co kdybych si teď pohrál/a i s tím druhým králíkem?', base: -4,
                reply: 'Hned jak babička jednou povolila, zkoušíš získat ještě víc. Přesně takhle manipulace postupuje - jeden malý ústupek vede k požadavku na další. Babiččino "ne" si zasloužilo respekt hned na začátku.' }
        ]
    },
    manipulative: {
        text: 'Dobře... dobře, pochovej si ho tedy, ale jen chvilku.',
        options: [
            { text: 'Promiň, babi, že jsem na tebe takhle tlačil/a. Díky, že mi věříš.', base: -2,
                reply: 'I když ses nakonec omluvil/a, babička povolila kvůli pocitu viny, který jsi v ní vyvolal(a), ne proto, že by se cítila v pohodě. Citové vydírání zůstává citovým vydíráním, i když se pak omluvíš.' },
            { text: 'Vidíš, nebylo to tak těžké, že mi věříš.', base: -4,
                reply: 'Babička povolila jen proto, že jsi ji obviňoval(a), že tě nemá ráda, dokud se nezačala cítit provinile. To je manipulace - používáš cizí pocit viny k tomu, abys dostal(a), co chceš.' },
            { text: 'Konečně! Měla jsi mi to dovolit hned.', base: -5,
                reply: 'Vydíral(a) jsi babičku pocitem viny, dokud nepovolila, a teď jí ještě vyčítáš, že váhala. Tohle je manipulace - tlačit na někoho citovým vydíráním, dokud neudělá, co chceš.' }
        ]
    }
};

const shuffled = <T, >(items: T[]) => [...items].sort(() => Math.random() - 0.5);

// The images are 16:9 but the game canvas is 4:3 - setDisplaySize(width, height) on its own would
// stretch them unevenly (narrower than they should be for their height). Scaling both axes by the
// same factor (covering the canvas, cropping whatever overflows) keeps them undistorted instead.
const fitCover = (image: Phaser.GameObjects.Image, width: number, height: number) =>
{
    const scale = Math.max(width / image.width, height / image.height);
    image.setDisplaySize(image.width * scale, image.height * scale);
};

// Walking up to the hay in the rabbit hutch opens the picture of granny among the rabbits (far, then close),
// followed by a 3-round conversation (3 answers each round) about the white rabbit she won't let the player
// hold: respecting her "no", politely pushing back, or pressuring her into it, each round shaping the next -
// same -5..5 score scale the other story scenes use. Enter / Esc / Space / a click on the "Pokračovat"
// button steps it forward; it opens again only after the player walks away and comes back.
export class HayStory
{
    private view?: Phaser.GameObjects.Container;
    private sprite?: Phaser.GameObjects.Image;
    private timer?: Phaser.Time.TimerEvent;
    private atHay = false;
    // 'seq' = pictures running, 'narrator' = the scene-setting line, 'playerLine' = the player's opening plea,
    // 'choose1'/'choose2'/'choose3' = each round's answer (granny's line and the choices share one box),
    // 'result' = the final score line.
    private step: 'idle' | 'seq' | 'narrator' | 'playerLine' | 'choose1' | 'choose2' | 'choose3' | 'result' = 'idle';
    private round1Order: typeof ROUND1_OPTIONS = [];
    private round2Order: { text: string; delta: number }[] = [];
    private round3Order: { text: string; base: number; reply: string }[] = [];
    private path: PathId = 'respectful';
    private delta = 0;
    // What the player said in rounds 1 and 2 (for the note the review is written from).
    private said1 = '';
    private said2 = '';

    constructor (
        private scene: Scene,
        private hayBoxes: BorderBox[],
        private boxContains: (box: BorderBox, x: number, y: number) => boolean,
        private characterLabel: () => string,
        private characterId: () => string
    )
    {
        const onChoice = (i: number) => this.choose(i);
        EventBus.on('story-dialog-choice', onChoice);
        scene.events.once('shutdown', () => EventBus.off('story-dialog-choice', onChoice));
    }

    get active () { return this.step !== 'idle'; }

    update (inPen: boolean, footX: number, footY: number)
    {
        if (!inPen)
        {
            this.atHay = false;
            return;
        }
        const near = this.hayBoxes.some(b => this.boxContains(
            { x: b.x - HAY_REACH, y: b.y - HAY_REACH, width: b.width + HAY_REACH * 2, height: b.height + HAY_REACH * 2 }, footX, footY));
        if (near && !this.atHay && this.step === 'idle') this.open();
        this.atHay = near;
    }

    private open ()
    {
        this.step = 'seq';
        const { width, height } = this.scene.scale;
        const backdrop = this.scene.add.rectangle(width / 2, height / 2, width, height, 0x000000, 0.75);
        const image = this.scene.add.image(width / 2, height / 2, 'babka-dal');
        fitCover(image, width, height);
        this.view = this.scene.add.container(0, 0, [backdrop, image]).setDepth(900);
        this.sprite = image;
        this.timer = this.scene.time.delayedCall(SWAP_MS, () => {
            if (!this.sprite) return;
            this.sprite.setTexture('babka-bliz');
            fitCover(this.sprite, width, height);
            this.showNarratorLine();
        });
    }

    private showNarratorLine ()
    {
        this.step = 'narrator';
        EventBus.emit('story-dialog-state', { open: true, speaker: 'Vypravěč', text: NARRATOR_LINE(), narrator: 1 });
    }

    private showPlayerLine ()
    {
        this.step = 'playerLine';
        EventBus.emit('story-dialog-state', { open: true, speaker: this.characterLabel(), text: PLAYER_LINE(), character: this.characterId() });
    }

    // Enter / Esc / Space / click on "Pokračovat": steps through the opening lines, or closes the final line.
    advance ()
    {
        if (this.step === 'narrator') this.showPlayerLine();
        else if (this.step === 'playerLine') this.showRound1();
        else if (this.step === 'result')
        {
            this.timer?.remove();
            this.view?.destroy();
            this.view = undefined;
            this.sprite = undefined;
            this.step = 'idle';
            markMini('babka');
            EventBus.emit('story-dialog-state', { open: false });
        }
    }

    // Granny's "no" and the answer choices stay on screen together, so her line doesn't scroll
    // away before the player gets to react to it.
    private showRound1 ()
    {
        this.step = 'choose1';
        this.round1Order = shuffled(ROUND1_OPTIONS);
        EventBus.emit('story-dialog-state', { open: true, speaker: 'Babička', text: GRANNY_LINE, choices: this.round1Order.map(o => o.text) });
    }

    private showRound2 ()
    {
        this.step = 'choose2';
        const round = ROUND2[this.path];
        this.round2Order = shuffled(round.options);
        EventBus.emit('story-dialog-state', { open: true, speaker: 'Babička', text: round.text, choices: this.round2Order.map(o => o.text) });
    }

    private showRound3 ()
    {
        this.step = 'choose3';
        const round = ROUND3[this.path];
        this.round3Order = shuffled(round.options);
        EventBus.emit('story-dialog-state', { open: true, speaker: 'Babička', text: round.text, choices: this.round3Order.map(o => o.text) });
    }

    private choose (i: number)
    {
        if (this.step === 'choose1')
        {
            const option = this.round1Order[i];
            if (!option) return;
            this.path = option.path;
            this.said1 = option.text;
            this.showRound2();
        }
        else if (this.step === 'choose2')
        {
            const option = this.round2Order[i];
            if (!option) return;
            this.delta = option.delta;
            this.said2 = option.text;
            this.showRound3();
        }
        else if (this.step === 'choose3')
        {
            const option = this.round3Order[i];
            if (!option) return;
            this.step = 'result';
            const score = Math.max(-5, Math.min(5, option.base + this.delta));
            // Here the player is not the victim: they are the one pushing granny (without knowing it is manipulation), so the note says so.
            reportTask('kralikarna', score, 5, `Hráč sám chtěl po babičce pochovat králíka, ona řekla ne, a on na ni tlačil (o manipulaci nevěděl). Řekl: 1) "${this.said1}" 2) "${this.said2}" 3) "${option.text}"`);
            EventBus.emit('story-dialog-state', { open: true, speaker: 'Vypravěč', text: option.reply, narrator: 1, score });
        }
    }
}
