import { Scene } from 'phaser';
import playgroundBenchUrl from '../../../sprites/story/park/playground-bench.jpg';
import deda1Url from '../../../sprites/story/park/deda1.jpg';
import deda2Url from '../../../sprites/story/park/deda2.jpg';
import deda3Url from '../../../sprites/story/park/deda3.jpg';
import { BorderBox } from './borders';
import { EventBus } from '../../EventBus';

export function preloadStoryImages (scene: Scene)
{
    scene.load.image('playground-bench', playgroundBenchUrl);
    scene.load.image('deda1', deda1Url);
    scene.load.image('deda2', deda2Url);
    scene.load.image('deda3', deda3Url);
}

export interface StorySequenceHost
{
    scene: Scene;
    isInRoom (): boolean;
    getFootOffset (): number;
    boxContainsScreenPoint (box: BorderBox, x: number, y: number): boolean;
    resetPlayerToIdle (): void;
    characterLabel (): string;
    characterId (): string;
    setCatButtonVisible (visible: boolean): void;
}

const DEDA_KEYS = ['deda1', 'deda2', 'deda3'];

// The park bench cutscene, shown once each time the player steps into the
// rampa zone: an HTML dialog box introduces the scene, and dismissing it
// kicks off an automatic deda1 -> deda2 -> deda3 reveal with a narrator
// line over the second frame.
export class StorySequence
{
    private rampaZones: BorderBox[] = [];
    private atRampa = false;
    private storyImage?: Phaser.GameObjects.Container;
    private storyImageSprite?: Phaser.GameObjects.Image;
    private dedaStarted = false;
    private dedaFinished = false;
    private dedaTimer?: Phaser.Time.TimerEvent;

    constructor (private host: StorySequenceHost) {}

    get active ()
    {
        return !!this.storyImage;
    }

    setRampaZones (zones: BorderBox[])
    {
        this.rampaZones = zones;
    }

    update (playerX: number, playerY: number)
    {
        const atRampa = !this.host.isInRoom()
            && this.rampaZones.some(zone => this.host.boxContainsScreenPoint(zone, playerX, playerY + this.host.getFootOffset()));

        if (atRampa && !this.atRampa)
        {
            this.open('playground-bench', {
                speaker: this.host.characterLabel(),
                text: 'Zde bude text dialogu...'
            });
        }
        this.atRampa = atRampa;
    }

    private open (key: string, dialog?: { speaker: string, text: string })
    {
        if (this.storyImage) return;

        const scene = this.host.scene;
        const { width, height } = scene.scale;
        const backdrop = scene.add.rectangle(width / 2, height / 2, width, height, 0x000000, 0.75);
        const image = scene.add.image(width / 2, height / 2, key);
        image.setDisplaySize(width, height);

        this.storyImage = scene.add.container(0, 0, [backdrop, image]).setDepth(900);
        this.storyImageSprite = image;
        this.dedaStarted = false;
        this.dedaFinished = false;
        backdrop.setInteractive();
        backdrop.on('pointerdown', () => this.dedaFinished ? this.close() : this.advance());

        this.host.resetPlayerToIdle();

        if (dialog)
        {
            EventBus.emit('story-dialog-state', {
                open: true,
                speaker: dialog.speaker,
                text: dialog.text,
                character: this.host.characterId()
            });
        }
        this.host.setCatButtonVisible(false);
    }

    // Click/Esc/Enter/Space while the story picture is up: dismiss the
    // dialog and kick off the grandfather reveal. Once that cycle has
    // started it runs to completion on its own timers — further presses
    // are ignored so an eager click can't skip past deda3. Once the
    // reveal reaches deda3 it stays on screen until the player dismisses
    // it with another press.
    advance ()
    {
        if (!this.storyImage) return;

        if (this.dedaFinished)
        {
            this.close();
            return;
        }

        if (this.dedaStarted) return;

        this.dedaStarted = true;
        EventBus.emit('story-dialog-state', { open: false });
        this.playDedaFrame(0);
    }

    private playDedaFrame (index: number)
    {
        if (!this.storyImageSprite) return;

        this.storyImageSprite.setTexture(DEDA_KEYS[index]);
        // Each deda picture has different native dimensions, so the
        // full-screen scale from the previous texture doesn't carry over.
        const { width, height } = this.host.scene.scale;
        this.storyImageSprite.setDisplaySize(width, height);

        if (index === 1 || index === DEDA_KEYS.length - 1)
        {
            EventBus.emit('story-dialog-state', {
                open: true,
                speaker: 'Vypravěč',
                text: 'Postarší muž snižuje vzdálenost mezi vámi a ním'
            });
        }
        else
        {
            EventBus.emit('story-dialog-state', { open: false });
        }

        if (index < DEDA_KEYS.length - 1)
        {
            this.dedaTimer = this.host.scene.time.delayedCall(750, () => this.playDedaFrame(index + 1));
        }
        else
        {
            this.dedaFinished = true;
        }
    }

    close ()
    {
        this.dedaTimer?.remove();
        this.dedaTimer = undefined;
        this.dedaStarted = false;
        this.dedaFinished = false;

        if (!this.storyImage) return;

        this.storyImage.destroy();
        this.storyImage = undefined;
        this.storyImageSprite = undefined;
        EventBus.emit('story-dialog-state', { open: false });
    }
}
