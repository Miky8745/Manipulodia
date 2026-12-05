import { Scene } from 'phaser';
import { markMini } from '../progressBridge';
import momSittingUrl from '/src/sprites/characters/mamka-sedi.png';
import momIconUrl from '/src/sprites/characters/mamka-ikona.png';

// Eliška's mum sits on the cushions of the tree house with a coffee. When the player comes close she talks to them:
// exactly two lines of her own (strudel, then hiding a cat in the "cat house"), each answered by the player.
export const MOM_TEXTURE = 'mamka-sedi';
export const MOM_TEXTURE_URL = momSittingUrl;

// Two frames (eyes open / blinking), drawn pre-scaled 3x so they show at 1:1.
export const MOM_FRAME = 138;

// Where she sits, in pixels of the tree house picture (on the cream cushion).
const MOM_IMAGE_X = 428;
const MOM_FEET_IMAGE_Y = 530;
// Where the mug is, relative to the sprite's bottom centre (for the steam).
const MUG_OFFSET = { x: 0, y: -56 };
const SPEAKER = 'Mamka Elišky';

const LINES = [
    'Ahoj! Nechceš štrúdl? Právě jsem ho upekla a ještě je teplý.',
    'A nechceš si schovat kočku k nám do kočkovatelny? Bude se jí u nás líbit.'
];
const farewell = (gender: 'm' | 'f' | null) => `Tak se nad tím v klidu rozmysli. Kdybys cokoli ${gender === 'f' ? 'potřebovala' : 'potřeboval'}, jsem tady.`;

// The few things she needs from the scene (the event bus and the player's gender are handed in, not imported).
interface Bus { emit (event: string, ...args: unknown[]): unknown; on (event: string, fn: (...args: any[]) => void): unknown }

export interface MomChatHost
{
    bus: Bus;
    playerGender (): 'm' | 'f' | null;
    scene: Scene;
    getPlayer (): Phaser.GameObjects.Sprite;
    toScreenCoords (x: number, y: number): { x: number; y: number };
    characterLabel (): string;
    characterId (): string;
    resetPlayerToIdle (): void;
}

export class MomChat
{
    private sprite?: Phaser.GameObjects.Sprite;
    private extras: Phaser.GameObjects.GameObject[] = [];
    private timers: Phaser.Time.TimerEvent[] = [];
    // 0 = not started, 1 = waiting for the answer to line 1, 2 = waiting for the answer to line 2, 3 = farewell shown, 4 = done
    private step = 0;
    private open = false;

    constructor (private host: MomChatHost)
    {
        host.bus.on('story-dialog-answer', (text: string) => this.onAnswer(text));
        // Enter / the touch "OK" button dismisses the farewell line.
        host.bus.on('hud-enter', () => this.advance());
        // The "Dobře" button of the farewell line.
        host.bus.on('story-dialog-ok', () => this.advance());
    }

    get active () { return this.open; }

    show ()
    {
        if (this.sprite) return;
        const pos = this.host.toScreenCoords(MOM_IMAGE_X, MOM_FEET_IMAGE_Y);
        const scene = this.host.scene;
        const depth = pos.y / 1000;
        this.sprite = scene.add.sprite(pos.x, pos.y, MOM_TEXTURE, 0).setOrigin(0.5, 1).setDepth(depth);

        // She blinks every few seconds.
        const blink = () => {
            if (!this.sprite) return;
            this.sprite.setFrame(1);
            this.timers.push(scene.time.delayedCall(150, () => this.sprite?.setFrame(0)));
            this.timers.push(scene.time.delayedCall(2200 + Math.random() * 3200, blink));
        };
        this.timers.push(scene.time.delayedCall(1500, blink));

        // Steam rising from the mug: three little puffs that drift up and fade, one after another.
        for (let i = 0; i < 3; i++)
        {
            const puff = scene.add.rectangle(pos.x + MUG_OFFSET.x + (i - 1) * 6, pos.y + MUG_OFFSET.y, 6, 6, 0xffffff, 0.7).setDepth(depth + 0.0005);
            scene.tweens.add({ targets: puff, y: puff.y - 34, alpha: 0, duration: 1800, delay: i * 600, repeat: -1, ease: 'Sine.easeOut',
                onRepeat: () => { puff.x = pos.x + MUG_OFFSET.x + (Math.random() - 0.5) * 14; } });
            this.extras.push(puff);
        }
    }

    hide ()
    {
        this.timers.forEach(t => t.remove());
        this.timers = [];
        this.extras.forEach(e => { this.host.scene.tweens.killTweensOf(e); e.destroy(); });
        this.extras = [];
        this.sprite?.destroy();
        this.sprite = undefined;
        if (this.open) this.close();
    }

    // The conversation no longer starts by itself: the "Konverzovat s mamkou Elišky" button (shown in the
    // tree_rozhovortrigger area) calls begin(). It can be held once per visit.
    get canStart () { return !!this.sprite && !this.open && this.step === 0; }

    begin ()
    {
        if (this.canStart) this.start();
    }

    private say (text: string, withAnswer: boolean, okLabel?: string)
    {
        this.host.bus.emit('story-dialog-state', { open: true, speaker: SPEAKER, text, portraitUrl: momIconUrl, askOpenAnswer: withAnswer, okLabel });
    }

    private start ()
    {
        this.open = true;
        this.step = 1;
        this.host.resetPlayerToIdle();
        this.say(LINES[0], true);
    }

    private onAnswer (text: string)
    {
        if (!this.open || (this.step !== 1 && this.step !== 2)) return;
        const answeredStep = this.step;
        this.step = 0.5; // ignore further answers while she "types"
        this.host.bus.emit('story-dialog-state', { open: true, speaker: this.host.characterLabel(), text, character: this.host.characterId(), askOpenAnswer: true, busy: true });

        this.host.scene.time.delayedCall(900, () => {
            if (!this.open) return;
            if (answeredStep === 1) { this.step = 2; this.say(LINES[1], true); }
            else { this.step = 3; this.say(farewell(this.host.playerGender()), false, 'Dobře'); }
        });
    }

    advance ()
    {
        if (!this.open || this.step !== 3) return;
        this.close();
    }

    private close ()
    {
        this.open = false;
        this.step = 4;
        markMini('mamka');
        this.host.bus.emit('story-dialog-state', { open: false });
    }
}
