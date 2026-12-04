import { Scene } from 'phaser';
import tadeasSheetUrl from '../../sprites/tadeas.png';
import zenaSheetUrl from '../../sprites/tadeas-zena.png';
import { EventBus } from '../EventBus';

const CAPTURED_KEYS = 'W,A,S,D,M';

const SPEED = 220;
const TARGET_CHARACTER_HEIGHT = 56;

type Character = 'tadeas' | 'zena';
type Facing = 'down' | 'up' | 'left';

const FRAME_DIMS: Record<Character, { width: number, height: number }> = {
    tadeas: { width: 456, height: 591 },
    zena: { width: 256, height: 384 }
};

// The actual drawn character only fills part of each frame (the rest is
// padding/shadow), and that fraction differs between the two sheets, so
// scaling by frame height alone made the girl render noticeably smaller.
// These are the measured pixel heights of the character art itself within
// a frame, used to normalize both to the same on-screen size.
const CONTENT_HEIGHT: Record<Character, number> = {
    tadeas: 551,
    zena: 276
};

function clamp (value: number, min: number, max: number)
{
    return Math.min(Math.max(value, min), max);
}

export class PlayDemo extends Scene
{
    private player!: Phaser.GameObjects.Sprite;
    private keys!: { W: Phaser.Input.Keyboard.Key, A: Phaser.Input.Keyboard.Key, S: Phaser.Input.Keyboard.Key, D: Phaser.Input.Keyboard.Key };
    private facing: Facing = 'down';
    private character: Character = 'tadeas';

    constructor ()
    {
        super('PlayDemo');
    }

    preload ()
    {
        this.load.spritesheet('tadeas', tadeasSheetUrl, {
            frameWidth: FRAME_DIMS.tadeas.width,
            frameHeight: FRAME_DIMS.tadeas.height
        });
        this.load.spritesheet('zena', zenaSheetUrl, {
            frameWidth: FRAME_DIMS.zena.width,
            frameHeight: FRAME_DIMS.zena.height
        });
    }

    create ()
    {
        const { width, height } = this.scale;

        this.add.grid(width / 2, height / 2, width, height, 64, 64, 0x0b1a2b, 1, 0x1f3a52, 1);

        for (const character of ['tadeas', 'zena'] as Character[])
        {
            this.anims.create({ key: `${character}-walk-down`, frames: this.anims.generateFrameNumbers(character, { start: 0, end: 3 }), frameRate: 8, repeat: -1 });
            this.anims.create({ key: `${character}-walk-up`, frames: this.anims.generateFrameNumbers(character, { start: 4, end: 7 }), frameRate: 8, repeat: -1 });
            this.anims.create({ key: `${character}-walk-left`, frames: this.anims.generateFrameNumbers(character, { start: 8, end: 11 }), frameRate: 8, repeat: -1 });
        }

        this.player = this.add.sprite(width / 2, height / 2, this.character, 0);
        this.applyCharacterScale();

        this.keys = this.input.keyboard!.addKeys('W,A,S,D') as typeof this.keys;
        this.input.keyboard!.on('keydown-M', () => this.toggleCharacter());

        const onConsoleToggle = (open: boolean) =>
        {
            const keyboard = this.input.keyboard!;
            keyboard.enabled = !open;
            if (open) keyboard.removeCapture(CAPTURED_KEYS);
            else keyboard.addCapture(CAPTURED_KEYS);
        };

        EventBus.on('console-toggle', onConsoleToggle);
        this.events.once('shutdown', () => EventBus.off('console-toggle', onConsoleToggle));
    }

    private applyCharacterScale ()
    {
        this.player.setScale(TARGET_CHARACTER_HEIGHT / CONTENT_HEIGHT[this.character]);
    }

    private toggleCharacter ()
    {
        this.character = this.character === 'tadeas' ? 'zena' : 'tadeas';

        const wasPlaying = this.player.anims.isPlaying;
        this.player.setTexture(this.character, this.idleFrame());
        this.applyCharacterScale();

        if (wasPlaying)
        {
            this.player.play(`${this.character}-walk-${this.facing}`, true);
        }
    }

    private idleFrame ()
    {
        return this.facing === 'down' ? 0 : this.facing === 'up' ? 4 : 8;
    }

    update (_time: number, delta: number)
    {
        const dt = delta / 1000;
        let dx = 0;
        let dy = 0;

        if (this.keys.A.isDown) dx -= 1;
        if (this.keys.D.isDown) dx += 1;
        if (this.keys.W.isDown) dy -= 1;
        if (this.keys.S.isDown) dy += 1;

        const moving = dx !== 0 || dy !== 0;

        if (moving)
        {
            const length = Math.sqrt(dx * dx + dy * dy);
            dx /= length;
            dy /= length;

            this.player.x += dx * SPEED * dt;
            this.player.y += dy * SPEED * dt;

            const halfW = this.player.displayWidth / 2;
            const halfH = this.player.displayHeight / 2;
            this.player.x = clamp(this.player.x, halfW, this.scale.width - halfW);
            this.player.y = clamp(this.player.y, halfH, this.scale.height - halfH);

            if (dx !== 0)
            {
                this.facing = 'left';
                this.player.setFlipX(dx < 0);
            }
            else
            {
                this.facing = dy < 0 ? 'up' : 'down';
                this.player.setFlipX(false);
            }

            this.player.play(`${this.character}-walk-${this.facing}`, true);
        }
        else
        {
            this.player.anims.stop();
            this.player.setTexture(this.character, this.idleFrame());
        }
    }
}
