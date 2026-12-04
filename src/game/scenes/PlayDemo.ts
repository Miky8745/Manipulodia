import { Scene } from 'phaser';

const SPEED = 220;

function clamp (value: number, min: number, max: number)
{
    return Math.min(Math.max(value, min), max);
}

export class PlayDemo extends Scene
{
    private player!: Phaser.GameObjects.Rectangle;
    private keys!: { W: Phaser.Input.Keyboard.Key, A: Phaser.Input.Keyboard.Key, S: Phaser.Input.Keyboard.Key, D: Phaser.Input.Keyboard.Key };

    constructor ()
    {
        super('PlayDemo');
    }

    create ()
    {
        const { width, height } = this.scale;

        this.add.grid(width / 2, height / 2, width, height, 64, 64, 0x0b1a2b, 1, 0x1f3a52, 1);

        this.player = this.add.rectangle(width / 2, height / 2, 48, 48, 0x4caf50);
        this.player.setStrokeStyle(4, 0x1b5e20);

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

        if (dx !== 0 || dy !== 0)
        {
            const length = Math.sqrt(dx * dx + dy * dy);
            dx /= length;
            dy /= length;

            this.player.x += dx * SPEED * dt;
            this.player.y += dy * SPEED * dt;

            const half = this.player.width / 2;
            this.player.x = clamp(this.player.x, half, this.scale.width - half);
            this.player.y = clamp(this.player.y, half, this.scale.height - half);
        }
    }
}
