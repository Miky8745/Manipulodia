import { Scene } from 'phaser';
import playerSheetUrl from '../../sprites/tadeas.png';

const SPEED = 220;
const FRAME_WIDTH = 456;
const FRAME_HEIGHT = 591;
const PLAYER_SCALE = 0.11;

function clamp (value: number, min: number, max: number)
{
    return Math.min(Math.max(value, min), max);
}

type Facing = 'down' | 'up' | 'left';

export class PlayDemo extends Scene
{
    private player!: Phaser.GameObjects.Sprite;
    private keys!: { W: Phaser.Input.Keyboard.Key, A: Phaser.Input.Keyboard.Key, S: Phaser.Input.Keyboard.Key, D: Phaser.Input.Keyboard.Key };
    private facing: Facing = 'down';

    constructor ()
    {
        super('PlayDemo');
    }

    preload ()
    {
        this.load.spritesheet('player', playerSheetUrl, {
            frameWidth: FRAME_WIDTH,
            frameHeight: FRAME_HEIGHT
        });
    }

    create ()
    {
        const { width, height } = this.scale;

        this.add.grid(width / 2, height / 2, width, height, 64, 64, 0x0b1a2b, 1, 0x1f3a52, 1);

        this.anims.create({ key: 'walk-down', frames: this.anims.generateFrameNumbers('player', { start: 0, end: 3 }), frameRate: 8, repeat: -1 });
        this.anims.create({ key: 'walk-up', frames: this.anims.generateFrameNumbers('player', { start: 4, end: 7 }), frameRate: 8, repeat: -1 });
        this.anims.create({ key: 'walk-left', frames: this.anims.generateFrameNumbers('player', { start: 8, end: 11 }), frameRate: 8, repeat: -1 });

        this.player = this.add.sprite(width / 2, height / 2, 'player', 0);
        this.player.setScale(PLAYER_SCALE);

        this.keys = this.input.keyboard!.addKeys('W,A,S,D') as typeof this.keys;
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
                this.player.play('walk-left', true);
            }
            else
            {
                this.facing = dy < 0 ? 'up' : 'down';
                this.player.setFlipX(false);
                this.player.play(`walk-${this.facing}`, true);
            }
        }
        else
        {
            this.player.anims.stop();
            const idleFrame = this.facing === 'down' ? 0 : this.facing === 'up' ? 4 : 8;
            this.player.setTexture('player', idleFrame);
        }
    }
}
