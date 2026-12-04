import { Scene } from 'phaser';
import { BorderBox } from './borders';

export interface DebugToolHost
{
    scene: Scene;
    getLiveBorders (): BorderBox[];
    getBackgroundScale (): number;
    toImageCoords (x: number, y: number): { x: number, y: number };
    toScreenCoords (x: number, y: number): { x: number, y: number };
}

// In-game border editor: B toggles it, Shift+B opens an empty scratch layer
// (background stays visible, only the box set resets) so you can sketch new
// boxes without existing ones in the way. Drag to add a box, Z to undo, X
// to export the current set as a borders.txt-style file.
export class DebugBorderTool
{
    private debugMode = false;
    private debugTarget: 'live' | 'clean' = 'live';
    private debugGraphics!: Phaser.GameObjects.Graphics;
    private debugLabel!: Phaser.GameObjects.Text;
    private cleanBorders: BorderBox[] = [];
    private dragStart: { x: number, y: number } | null = null;

    constructor (private host: DebugToolHost) {}

    get active ()
    {
        return this.debugMode;
    }

    create ()
    {
        const scene = this.host.scene;

        this.debugGraphics = scene.add.graphics().setDepth(1000);
        this.debugLabel = scene.add.text(8, 8, '', {
            fontSize: '14px',
            color: '#00ff88',
            backgroundColor: '#000000aa',
            padding: { x: 6, y: 4 }
        }).setDepth(1001).setVisible(false);

        scene.input.keyboard!.on('keydown-B', (event: KeyboardEvent) => {
            if (event.shiftKey) this.enterCleanLayer();
            else this.toggle();
        });
        scene.input.keyboard!.on('keydown-Z', () => { if (this.debugMode) this.undoLastBorder(); });
        scene.input.keyboard!.on('keydown-X', () => { if (this.debugMode) this.exportBorders(); });

        // Right click is used to delete boxes, so the browser menu must not open.
        scene.input.mouse?.disableContextMenu();

        scene.input.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
            if (!this.debugMode) return;
            if (pointer.rightButtonDown())
            {
                this.dragStart = null;
                this.deleteBorderAt(pointer.x, pointer.y);
                return;
            }
            this.dragStart = { x: pointer.x, y: pointer.y };
        });

        scene.input.on('pointermove', (pointer: Phaser.Input.Pointer) => {
            if (!this.debugMode || !this.dragStart) return;
            this.render(pointer.x, pointer.y);
        });

        scene.input.on('pointerup', (pointer: Phaser.Input.Pointer) => {
            if (!this.debugMode || !this.dragStart) return;
            this.commitBorder(this.dragStart, { x: pointer.x, y: pointer.y });
            this.dragStart = null;
            this.render();
        });
    }

    private activeBorders (): BorderBox[]
    {
        return this.debugTarget === 'clean' ? this.cleanBorders : this.host.getLiveBorders();
    }

    toggle ()
    {
        if (this.debugMode)
        {
            this.exit();
            return;
        }

        this.debugMode = true;
        this.debugTarget = 'live';
        this.dragStart = null;
        this.debugLabel.setVisible(true);
        this.debugLabel.setText('DEBUG — drag: new box  right click: delete box  Z: undo  X: export borders.txt  B: exit');
        this.render();
    }

    enterCleanLayer ()
    {
        this.debugMode = true;
        this.debugTarget = 'clean';
        this.cleanBorders = [];
        this.dragStart = null;
        this.debugLabel.setVisible(true);
        this.debugLabel.setText('DEBUG (clean layer) — drag: new box  right click: delete box  Z: undo  X: export clean_layer.txt  B: exit');
        this.render();
    }

    private exit ()
    {
        this.debugMode = false;
        this.dragStart = null;
        this.debugLabel.setVisible(false);
        this.debugGraphics.clear();
    }

    private commitBorder (start: { x: number, y: number }, end: { x: number, y: number })
    {
        const screenW = Math.abs(end.x - start.x);
        const screenH = Math.abs(end.y - start.y);
        if (screenW < 4 || screenH < 4) return;

        const topLeft = this.host.toImageCoords(Math.min(start.x, end.x), Math.min(start.y, end.y));
        const backgroundScale = this.host.getBackgroundScale();

        this.activeBorders().push({
            x: Math.round(topLeft.x),
            y: Math.round(topLeft.y),
            width: Math.round(screenW / backgroundScale),
            height: Math.round(screenH / backgroundScale)
        });
    }

    // Removes the topmost (last drawn) box under the cursor.
    private deleteBorderAt (screenX: number, screenY: number)
    {
        const borders = this.activeBorders();
        const scale = this.host.getBackgroundScale();

        for (let i = borders.length - 1; i >= 0; i--)
        {
            const b = borders[i];
            const topLeft = this.host.toScreenCoords(b.x, b.y);
            if (screenX >= topLeft.x && screenX <= topLeft.x + b.width * scale
                && screenY >= topLeft.y && screenY <= topLeft.y + b.height * scale)
            {
                borders.splice(i, 1);
                break;
            }
        }
        this.render();
    }

    private undoLastBorder ()
    {
        this.activeBorders().pop();
        this.render();
    }

    private exportBorders ()
    {
        const content = this.activeBorders().map(b => `${b.x},${b.y},${b.width},${b.height}`).join('\n');
        const blob = new Blob([content], { type: 'text/plain' });
        const url = URL.createObjectURL(blob);

        const link = document.createElement('a');
        link.href = url;
        link.download = this.debugTarget === 'clean' ? 'clean_layer.txt' : 'borders.txt';
        link.click();

        URL.revokeObjectURL(url);
    }

    // Redraws every committed border plus, while dragging, a live preview
    // rectangle from the drag start to (previewX, previewY).
    private render (previewX?: number, previewY?: number)
    {
        this.debugGraphics.clear();
        if (!this.debugMode) return;

        const backgroundScale = this.host.getBackgroundScale();

        this.debugGraphics.lineStyle(2, 0x00ff88, 1);
        this.debugGraphics.fillStyle(0x00ff88, 0.15);

        for (const border of this.activeBorders())
        {
            const topLeft = this.host.toScreenCoords(border.x, border.y);
            const w = border.width * backgroundScale;
            const h = border.height * backgroundScale;
            this.debugGraphics.fillRect(topLeft.x, topLeft.y, w, h);
            this.debugGraphics.strokeRect(topLeft.x, topLeft.y, w, h);
        }

        if (this.dragStart && previewX !== undefined && previewY !== undefined)
        {
            const x0 = Math.min(this.dragStart.x, previewX);
            const y0 = Math.min(this.dragStart.y, previewY);
            const w = Math.abs(previewX - this.dragStart.x);
            const h = Math.abs(previewY - this.dragStart.y);

            this.debugGraphics.lineStyle(2, 0xff4444, 1);
            this.debugGraphics.strokeRect(x0, y0, w, h);
        }
    }
}
