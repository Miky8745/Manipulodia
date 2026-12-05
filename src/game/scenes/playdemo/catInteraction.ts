import { Scene } from 'phaser';
import { BorderBox } from './borders';
import { EventBus } from '../../EventBus';

export interface CatInteractionHost
{
    scene: Scene;
    isInRoom (): boolean;
    isInClass (): boolean;
    getPlayer (): Phaser.GameObjects.Sprite;
    boxContainsScreenPoint (box: BorderBox, x: number, y: number): boolean;
    toScreenCoords (x: number, y: number): { x: number; y: number };
}

// The "Pohladit" (pet) button is an HTML component (PetCatButton) driven by
// the 'cat-zone' event; it asks for a pet through 'cat-pet-request'.
export class CatInteraction
{
    private catZones: BorderBox[] = [];
    private meowArea?: BorderBox;
    private catButtonShown = false;
    private meowText!: Phaser.GameObjects.Text;

    constructor (private host: CatInteractionHost) {}

    setCatZones (zones: BorderBox[])
    {
        this.catZones = zones;
    }

    // The "meow" text pops up in the middle of this area (meow_bounding.txt).
    setMeowArea (area?: BorderBox)
    {
        this.meowArea = area;
    }

    create ()
    {
        const scene = this.host.scene;

        const onCatPetRequest = () => { if (this.catButtonShown) this.showMeow(); };
        EventBus.on('cat-pet-request', onCatPetRequest);
        scene.events.once('shutdown', () => EventBus.off('cat-pet-request', onCatPetRequest));

        this.meowText = scene.add.text(0, 0, 'meow', {
            fontFamily: '"Press Start 2P", monospace',
            fontSize: '32px',
            color: '#ffffff',
            stroke: '#000000',
            strokeThickness: 8
        }).setOrigin(0.5).setDepth(501).setVisible(false);
    }

    update ()
    {
        const player = this.host.getPlayer();
        const atCat = this.host.isInRoom() && !this.host.isInClass()
            && this.catZones.some(zone => this.host.boxContainsScreenPoint(zone, player.x, player.y));

        this.setVisible(atCat);
    }

    // Tell the HTML button where to float (just above the player's head) and whether to show.
    setVisible (visible: boolean)
    {
        if (!visible && !this.catButtonShown) return;
        this.catButtonShown = visible;

        const player = this.host.getPlayer();
        EventBus.emit('cat-zone', {
            visible,
            x: player.x,
            y: player.y - player.displayHeight / 2
        });
    }

    private showMeow ()
    {
        const scene = this.host.scene;
        const player = this.host.getPlayer();
        const a = this.meowArea;
        const pos = a
            ? this.host.toScreenCoords(a.x + a.width / 2, a.y + a.height / 2)
            : { x: player.x, y: player.y - player.displayHeight / 2 - 160 };

        scene.tweens.killTweensOf(this.meowText);
        this.meowText
            .setPosition(pos.x, pos.y)
            .setAlpha(1)
            .setVisible(true);
        scene.tweens.add({
            targets: this.meowText,
            y: this.meowText.y - 48,
            alpha: 0,
            duration: 1200,
            ease: 'Quad.easeOut',
            onComplete: () => this.meowText.setVisible(false)
        });
    }
}
