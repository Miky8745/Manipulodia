import { Scene } from 'phaser';
import { EventBus } from '../../EventBus';
import { playerGender } from '../progressBridge';

// The intro picture (the chalet): src/sprites/story/uvod/uvod-foto.jpg. Missing picture = text only.
const urls = import.meta.glob('/src/sprites/story/uvod/uvod-foto.{jpg,jpeg,png}', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
const CHALET_URL = Object.values(urls)[0];
const KEY = 'uvod-foto';
const NARRATOR_DELAY_MS = 1000;

// Set by the short manual when the player finishes it; the intro below then opens once when the game starts.
export const CHALET_PENDING_KEY = 'manipulodia-chalet-pending';

export function preloadIntroStory (scene: Scene)
{
    if (CHALET_URL) scene.load.image(KEY, CHALET_URL);
}

// Short windows (about two sentences each) so the text stays within the height of the narrator's figure.
const PAGES = (): string[] => [
    'Vítej ve světě, kde ne každý myslí své úmysly upřímně!',
    'Manipulace je způsob, kterým se někdo snaží ovlivnit tvoje chování nebo rozhodování ve svůj prospěch.',
    'Může mít mnoho podob – od milého přemlouvání přes vyvolávání pocitu viny až po vyhrožování.',
    'Ne vždy je snadné manipulaci odhalit. Často se skrývá za běžnými situacemi a slovy.',
    'V této hře tě čeká několik různých příběhů.',
    `Tvým úkolem bude poznat, kde se manipulace skrývá, a rozhodnout se, jak bys v dané situaci ${playerGender() === 'f' ? 'reagovala' : 'reagoval'}.`,
    'Dokážeš ochránit svoji postavičku před manipulací?'
];

// After the manual: the picture of the chalet opens and the narrator explains what manipulation is and where to find it.
export class IntroStory
{
    private view?: Phaser.GameObjects.Container;
    private page = -1;
    private shown = false;
    private outro = false;
    private image?: Phaser.GameObjects.Image;

    constructor (private scene: Scene) {}

    get active () { return this.page >= 0 || this.outro; }

    start ()
    {
        let pending = false;
        try { pending = localStorage.getItem(CHALET_PENDING_KEY) === '1'; localStorage.removeItem(CHALET_PENDING_KEY); } catch { /* storage blocked */ }
        if (!pending) return;
        const { width, height } = this.scene.scale;
        if (this.scene.textures.exists(KEY))
        {
            const backdrop = this.scene.add.rectangle(width / 2, height / 2, width, height, 0x000000, 1);
            const image = this.scene.add.image(width / 2, height / 2, KEY).setDisplaySize(width, height);
            this.image = image;
            this.view = this.scene.add.container(0, 0, [backdrop, image]).setDepth(900);
        }
        // The picture opens first; the narrator joins after a one second pause.
        this.page = 0;
        this.scene.time.delayedCall(NARRATOR_DELAY_MS, () => { if (this.page === 0) this.show(0); });
    }

    private show (page: number)
    {
        this.page = page;
        this.shown = true;
        EventBus.emit('story-dialog-state', { open: true, speaker: 'Vypravěč', text: PAGES()[page], narrator: 1 });
    }

    // Enter / Esc / Space / the "Pokračovat" button: next page, after the last one the picture closes.
    advance ()
    {
        if (!this.active || !this.shown) return;
        if (this.page + 1 < PAGES().length) { this.show(this.page + 1); return; }
        this.page = -1;
        this.shown = false;
        EventBus.emit('story-dialog-state', { open: false });
        this.finish();
    }

    // Outro: a "Welcome!" pop-up bounces in the middle of the picture, then the picture and the pop-up dissolve (slow zoom + fade).
    private finish ()
    {
        this.outro = true;
        const { width, height } = this.scene.scale;
        const panel = this.scene.add.rectangle(width / 2, height / 2, Math.min(620, width * 0.8), 170, 0x540d1b, 1)
            .setStrokeStyle(4, 0x000000).setDepth(950).setAlpha(0).setScale(0.4);
        const label = this.scene.add.text(width / 2, height / 2, 'Welcome!', { fontFamily: '"Press Start 2P", monospace', fontSize: '42px', color: '#ffffff' })
            .setOrigin(0.5).setDepth(951).setAlpha(0).setScale(0.4);
        const popup = [panel, label];
        this.scene.tweens.add({
            targets: popup, alpha: 1, scale: 1, duration: 500, ease: 'Back.Out',
            onComplete: () => {
                this.scene.time.delayedCall(1300, () => {
                    this.scene.tweens.add({ targets: popup, alpha: 0, scale: 1.2, duration: 600, ease: 'Sine.In' });
                    if (this.image) this.scene.tweens.add({ targets: this.image, scale: this.image.scale * 1.12, duration: 1200, ease: 'Sine.In' });
                    this.scene.tweens.add({
                        targets: this.view ?? [], alpha: 0, duration: 1200, ease: 'Sine.InOut',
                        onComplete: () => this.done(popup)
                    });
                    if (!this.view) this.scene.time.delayedCall(600, () => this.done(popup));
                });
            }
        });
    }

    private done (popup: Phaser.GameObjects.GameObject[])
    {
        popup.forEach(o => o.destroy());
        this.view?.destroy();
        this.view = undefined;
        this.image = undefined;
        this.outro = false;
        EventBus.emit('intro-done');
    }
}
