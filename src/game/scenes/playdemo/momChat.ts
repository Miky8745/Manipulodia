import { Scene } from 'phaser';
import momSittingUrl from '/src/sprites/characters/mamka-sedi.png';
import momIconUrl from '/src/sprites/characters/mamka-ikona.png';

// Eliška's mum sits on the cushions of the tree house with a coffee. When the player comes close she talks to them:
// exactly two lines of her own (strudel, then hiding a cat in the "cat house"), each answered by the player.
export const MOM_TEXTURE = 'mamka-sedi';
export const MOM_TEXTURE_URL = momSittingUrl;

// Where she sits, in pixels of the tree house picture (on the cream cushion), and how big she is on screen.
const MOM_IMAGE_X = 430;
const MOM_FEET_IMAGE_Y = 548;
const MOM_DISPLAY_HEIGHT = 56 * 3 * 0.72; // the standing avatar is 56 * 3 px tall in the tree house; she sits
const TALK_DISTANCE = 290;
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
    private sprite?: Phaser.GameObjects.Image;
    // 0 = not started, 1 = waiting for the answer to line 1, 2 = waiting for the answer to line 2, 3 = farewell shown, 4 = done
    private step = 0;
    private open = false;

    constructor (private host: MomChatHost)
    {
        host.bus.on('story-dialog-answer', (text: string) => this.onAnswer(text));
        // Enter / the touch "OK" button dismisses the farewell line.
        host.bus.on('hud-enter', () => this.advance());
    }

    get active () { return this.open; }

    show ()
    {
        if (this.sprite) return;
        const pos = this.host.toScreenCoords(MOM_IMAGE_X, MOM_FEET_IMAGE_Y);
        this.sprite = this.host.scene.add.image(pos.x, pos.y, MOM_TEXTURE).setOrigin(0.5, 1).setDepth(5);
        const ratio = this.sprite.width / this.sprite.height;
        this.sprite.setDisplaySize(MOM_DISPLAY_HEIGHT * ratio, MOM_DISPLAY_HEIGHT);
    }

    hide ()
    {
        this.sprite?.destroy();
        this.sprite = undefined;
        if (this.open) this.close();
    }

    // Called every frame while the player is in the tree house.
    update ()
    {
        if (!this.sprite || this.open || this.step !== 0) return;
        const player = this.host.getPlayer();
        const dx = player.x - this.sprite.x;
        const dy = player.y - (this.sprite.y - this.sprite.displayHeight / 2);
        if (Math.hypot(dx, dy) < TALK_DISTANCE) this.start();
    }

    private say (text: string, withAnswer: boolean)
    {
        this.host.bus.emit('story-dialog-state', { open: true, speaker: SPEAKER, text, portraitUrl: momIconUrl, askOpenAnswer: withAnswer });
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
            else { this.step = 3; this.say(farewell(this.host.playerGender()), false); }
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
        this.host.bus.emit('story-dialog-state', { open: false });
    }
}
