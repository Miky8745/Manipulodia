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

    private catSound!: Phaser.Sound.BaseSound;
    // Same wandering-pitch treatment as the walking loop, just a gentler range
    // since this is a single meow rather than a continuous loop.
    private catPitch = 1;
    private catPitchTarget = 1;
    private catPitchRetargetAt = 0;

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

        this.catSound = scene.sound.add('cat-sfx', { volume: 0.6 });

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

        if (this.catSound.isPlaying) this.updateCatPitch();
    }

    // Eases the meow's playback rate towards a new random target every ~0.3-0.6s,
    // so pitch and speed wander slightly for the sound's duration instead of staying flat.
    private updateCatPitch ()
    {
        const time = this.host.scene.time.now;

        if (time >= this.catPitchRetargetAt)
        {
            this.catPitchTarget = 0.92 + Math.random() * 0.16;
            this.catPitchRetargetAt = time + 300 + Math.random() * 300;
        }

        this.catPitch += (this.catPitchTarget - this.catPitch) * 0.08;
        (this.catSound as Phaser.Sound.WebAudioSound).setRate(this.catPitch);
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

        this.catPitch = this.catPitchTarget = 0.92 + Math.random() * 0.16;
        this.catPitchRetargetAt = scene.time.now + 300 + Math.random() * 300;
        this.catSound.play(undefined, { rate: this.catPitch });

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
