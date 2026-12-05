import { Scene } from 'phaser';
import { EventBus } from '../../EventBus';

// Put the picture of the chalet into src/sprites/story/uvod/ as chalet.jpg (png / jpeg work too). Missing picture = text only.
const urls = import.meta.glob('/src/sprites/story/uvod/chalet*.{jpg,jpeg,png}', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
const CHALET_URL = Object.values(urls)[0];
const KEY = 'chalet';

// Set by the short manual when the player finishes it; the intro below then opens once when the game starts.
export const CHALET_PENDING_KEY = 'manipulodia-chalet-pending';

export function preloadIntroStory (scene: Scene)
{
    if (CHALET_URL) scene.load.image(KEY, CHALET_URL);
}

const PAGES = [
    'Vítej! Než vyrazíš, řeknu ti, o čem tahle hra je. Jde o manipulaci. Manipulace je, když se tě někdo snaží přimět, abys udělal, co chce on, a ne ty. Používá k tomu lichotky, lži, tlak, strach nebo sliby odměny.',
    'Najdeš ji všude, kde se s někým bavíš: v chatu, na Snapchatu a Instagramu, v SMS s podivným odkazem, ale i venku, když tě osloví cizí člověk v parku, ve třídě nebo na výletě. Ve hře ji budeš odhalovat a zkoušet, jak se jí bránit.'
];

// After the manual: the picture of the chalet opens and the narrator explains what manipulation is and where to find it.
export class IntroStory
{
    private view?: Phaser.GameObjects.Container;
    private page = -1;

    constructor (private scene: Scene) {}

    get active () { return this.page >= 0; }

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
            this.view = this.scene.add.container(0, 0, [backdrop, image]).setDepth(900);
        }
        this.show(0);
    }

    private show (page: number)
    {
        this.page = page;
        EventBus.emit('story-dialog-state', { open: true, speaker: 'Vypravěč', text: PAGES[page], narrator: 1 });
    }

    // Enter / Esc / Space / the "Pokračovat" button: next page, after the last one the picture closes.
    advance ()
    {
        if (!this.active) return;
        if (this.page + 1 < PAGES.length) { this.show(this.page + 1); return; }
        this.page = -1;
        this.view?.destroy();
        this.view = undefined;
        EventBus.emit('story-dialog-state', { open: false });
    }
}
