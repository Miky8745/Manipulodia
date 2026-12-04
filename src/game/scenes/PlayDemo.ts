import { Scene } from 'phaser';
import tadeasSheetUrl from '../../sprites/characters/tadeas.png';
import zenaSheetUrl from '../../sprites/characters/tadeas-zena.png';
import alzakSheetUrl from '../../sprites/characters/alzak.png';
import lukasSheetUrl from '../../sprites/characters/lukas.png';
import mikulasSheetUrl from '../../sprites/characters/mikulas.png';
import ondraSheetUrl from '../../sprites/characters/ondra.png';
import prusaSheetUrl from '../../sprites/characters/prusa.png';
import robotSheetUrl from '../../sprites/characters/robot.png';
import stepanSheetUrl from '../../sprites/characters/stepan.png';
import tomasSheetUrl from '../../sprites/characters/tomas.png';
import backgroundUrl from '../../sprites/environments/main.jpg';
import roomBackgroundUrl from '../../sprites/environments/room.jpg';
import classBackgroundUrl from '../../sprites/environments/class.jpg';
import playgroundBenchUrl from '../../sprites/story/park/playground-bench.jpg';
import deda1Url from '../../sprites/story/park/deda1.jpg';
import deda2Url from '../../sprites/story/park/deda2.jpg';
import deda3Url from '../../sprites/story/park/deda3.jpg';
import internetBackgroundUrl from '../../sprites/environments/internet.jpg';
import bordersText from '../../bounding_boxes/borders.txt?raw';
import roomTriggerText from '../../bounding_boxes/room.txt?raw';
import classEntryText from '../../bounding_boxes/class_entry.txt?raw';
import house1BordersText from '../../bounding_boxes/house_1.txt?raw';
import spaceEntresText from '../../bounding_boxes/space_entres.txt?raw';
import catPettingText from '../../bounding_boxes/cat_petting.txt?raw';
import rampaText from '../../bounding_boxes/rampa.txt?raw';
import { CHARACTERS } from '../../characters';
import { EventBus } from '../EventBus';

const CAPTURED_KEYS = 'W,A,S,D';

const SPEED = 220;
const TARGET_CHARACTER_HEIGHT = 56;
const FOOT_OFFSET = TARGET_CHARACTER_HEIGHT * 0.4;
const ROOM_CHARACTER_SCALE_MULTIPLIER = 3;
const CLASS_CHARACTER_SCALE_MULTIPLIER = 2;
const TRANSITION_MS = 350;

type Character = 'tadeas' | 'zena' | 'alzak' | 'lukas' | 'mikulas' | 'ondra' | 'prusa' | 'robot' | 'stepan' | 'tomas';
const CHARACTER_ORDER: Character[] = ['tadeas', 'zena', 'alzak', 'lukas', 'mikulas', 'ondra', 'prusa', 'robot', 'stepan', 'tomas'];
type Facing = 'down' | 'up' | 'left';

interface BorderBox
{
    x: number;
    y: number;
    width: number;
    height: number;
}

const FRAME_DIMS: Record<Character, { width: number, height: number }> = {
    tadeas: { width: 456, height: 591 },
    zena: { width: 256, height: 384 },
    alzak: { width: 128, height: 171 },
    lukas: { width: 128, height: 171 },
    mikulas: { width: 128, height: 171 },
    ondra: { width: 128, height: 171 },
    prusa: { width: 128, height: 171 },
    robot: { width: 128, height: 171 },
    stepan: { width: 128, height: 171 },
    tomas: { width: 128, height: 171 }
};

// The actual drawn character only fills part of each frame (the rest is
// padding/shadow), and that fraction differs between the two sheets, so
// scaling by frame height alone made the girl render noticeably smaller.
// These are the measured pixel heights of the character art itself within
// a frame, used to normalize both to the same on-screen size.
const CONTENT_HEIGHT: Record<Character, number> = {
    tadeas: 551,
    zena: 276,
    alzak: 164,
    lukas: 163,
    mikulas: 156,
    ondra: 150,
    prusa: 151,
    robot: 163,
    stepan: 156,
    tomas: 153
};

// Character chosen on the selection page (?postava=...), default tadeas.
function initialCharacter (): Character
{
    const wanted = new URLSearchParams(window.location.search).get('postava');
    return CHARACTER_ORDER.find(c => c === wanted) ?? 'tadeas';
}

function clamp (value: number, min: number, max: number)
{
    return Math.min(Math.max(value, min), max);
}

function parseBorders (text: string): BorderBox[]
{
    return text
        .split('\n')
        .map(line => line.trim())
        .filter(line => line.length > 0)
        .map(line => {
            const [x, y, width, height] = line.split(',').map(Number);
            return { x, y, width, height };
        });
}

export class PlayDemo extends Scene
{
    private player!: Phaser.GameObjects.Sprite;
    private background!: Phaser.GameObjects.Image;
    private backgroundScale = 1;
    private keys!: { W: Phaser.Input.Keyboard.Key, A: Phaser.Input.Keyboard.Key, S: Phaser.Input.Keyboard.Key, D: Phaser.Input.Keyboard.Key };
    private facing: Facing = 'down';
    private character: Character = initialCharacter();

    private debugMode = false;
    private debugTarget: 'live' | 'clean' = 'live';
    private debugGraphics!: Phaser.GameObjects.Graphics;
    private debugLabel!: Phaser.GameObjects.Text;
    private borders: BorderBox[] = [];
    private cleanBorders: BorderBox[] = [];
    private dragStart: { x: number, y: number } | null = null;

    private inRoom = false;
    private transitioning = false;
    private atComputer = false;
    private inOnlineWorld = false;
    private roomTrigger!: BorderBox;
    private classEntry!: BorderBox;
    // The classroom reuses the "inside a room" state (inRoom stays true) and just swaps the picture.
    private inClass = false;
    private mainBorders: BorderBox[] = [];
    private house1Borders: BorderBox[] = [];
    private spaceEntres: BorderBox[] = [];
    private catZones: BorderBox[] = [];
    private rampaZones: BorderBox[] = [];
    private atRampa = false;
    private storyImage?: Phaser.GameObjects.Container;
    private storyImageSprite?: Phaser.GameObjects.Image;
    private dedaStarted = false;
    private dedaTimer?: Phaser.Time.TimerEvent;
    private catButtonShown = false;
    private meowText!: Phaser.GameObjects.Text;

    constructor ()
    {
        super('PlayDemo');
    }

    preload ()
    {
        this.load.image('background', backgroundUrl);
        this.load.image('room-background', roomBackgroundUrl);
        this.load.image('class-background', classBackgroundUrl);
        this.load.image('playground-bench', playgroundBenchUrl);
        this.load.image('deda1', deda1Url);
        this.load.image('deda2', deda2Url);
        this.load.image('deda3', deda3Url);
        this.load.image('internet-background', internetBackgroundUrl);
        this.load.spritesheet('tadeas', tadeasSheetUrl, {
            frameWidth: FRAME_DIMS.tadeas.width,
            frameHeight: FRAME_DIMS.tadeas.height
        });
        this.load.spritesheet('zena', zenaSheetUrl, {
            frameWidth: FRAME_DIMS.zena.width,
            frameHeight: FRAME_DIMS.zena.height
        });

        const extraSheets: [Character, string][] = [
            ['alzak', alzakSheetUrl],
            ['lukas', lukasSheetUrl],
            ['mikulas', mikulasSheetUrl],
            ['ondra', ondraSheetUrl],
            ['prusa', prusaSheetUrl],
            ['robot', robotSheetUrl],
            ['stepan', stepanSheetUrl],
            ['tomas', tomasSheetUrl]
        ];

        for (const [character, url] of extraSheets)
        {
            this.load.spritesheet(character, url, {
                frameWidth: FRAME_DIMS[character].width,
                frameHeight: FRAME_DIMS[character].height
            });
        }
    }

    create ()
    {
        const { width, height } = this.scale;

        this.background = this.add.image(width / 2, height / 2, 'background');
        this.backgroundScale = Math.max(width / this.background.width, height / this.background.height);
        this.background.setScale(this.backgroundScale);

        this.mainBorders = parseBorders(bordersText);
        this.borders = this.mainBorders;
        this.roomTrigger = parseBorders(roomTriggerText)[0];
        this.classEntry = parseBorders(classEntryText)[0];
        this.house1Borders = parseBorders(house1BordersText);
        this.spaceEntres = parseBorders(spaceEntresText);
        this.catZones = parseBorders(catPettingText);
        this.rampaZones = parseBorders(rampaText);

        for (const character of CHARACTER_ORDER)
        {
            this.anims.create({ key: `${character}-walk-down`, frames: this.anims.generateFrameNumbers(character, { start: 0, end: 3 }), frameRate: 8, repeat: -1 });
            this.anims.create({ key: `${character}-walk-up`, frames: this.anims.generateFrameNumbers(character, { start: 4, end: 7 }), frameRate: 8, repeat: -1 });
            this.anims.create({ key: `${character}-walk-left`, frames: this.anims.generateFrameNumbers(character, { start: 8, end: 11 }), frameRate: 8, repeat: -1 });
        }

        this.player = this.add.sprite(width / 2, height / 2, this.character, 0);
        this.applyCharacterScale();

        // The "Pohladit" button is an HTML component (PetCatButton) driven by 'cat-zone'
        // events; it asks for a pet through 'cat-pet-request'.
        const onCatPetRequest = () => { if (this.catButtonShown) this.showMeow(); };
        EventBus.on('cat-pet-request', onCatPetRequest);
        this.events.once('shutdown', () => EventBus.off('cat-pet-request', onCatPetRequest));

        this.meowText = this.add.text(0, 0, 'meow', {
            fontFamily: '"Press Start 2P", monospace',
            fontSize: '16px',
            color: '#ffffff',
            stroke: '#000000',
            strokeThickness: 4
        }).setOrigin(0.5, 1).setDepth(501).setVisible(false);

        this.keys = this.input.keyboard!.addKeys('W,A,S,D') as typeof this.keys;

        for (const key of ['ESC', 'ENTER', 'SPACE'])
        {
            this.input.keyboard!.on(`keydown-${key}`, () => this.advanceStory());
        }

        this.debugGraphics = this.add.graphics().setDepth(1000);
        this.debugLabel = this.add.text(8, 8, '', {
            fontSize: '14px',
            color: '#00ff88',
            backgroundColor: '#000000aa',
            padding: { x: 6, y: 4 }
        }).setDepth(1001).setVisible(false);

        this.input.keyboard!.on('keydown-B', (event: KeyboardEvent) => {
            if (event.shiftKey) this.enterCleanLayer();
            else this.toggleDebugMode();
        });
        this.input.keyboard!.on('keydown-Z', () => { if (this.debugMode) this.undoLastBorder(); });
        this.input.keyboard!.on('keydown-X', () => { if (this.debugMode) this.exportBorders(); });

        this.input.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
            if (!this.debugMode) return;
            this.dragStart = { x: pointer.x, y: pointer.y };
        });

        this.input.on('pointermove', (pointer: Phaser.Input.Pointer) => {
            if (!this.debugMode || !this.dragStart) return;
            this.renderDebug(pointer.x, pointer.y);
        });

        this.input.on('pointerup', (pointer: Phaser.Input.Pointer) => {
            if (!this.debugMode || !this.dragStart) return;
            this.commitBorder(this.dragStart, { x: pointer.x, y: pointer.y });
            this.dragStart = null;
            this.renderDebug();
        });

        const onConsoleToggle = (open: boolean) =>
        {
            const keyboard = this.input.keyboard!;
            keyboard.enabled = !open;
            if (open) keyboard.removeCapture(CAPTURED_KEYS);
            else keyboard.addCapture(CAPTURED_KEYS);
        };

        EventBus.on('console-toggle', onConsoleToggle);
        this.events.once('shutdown', () => EventBus.off('console-toggle', onConsoleToggle));

        const onLeaveRoomRequest = () =>
        {
            if (this.inRoom && !this.transitioning) this.leaveRoom();
        };

        EventBus.on('leave-room-request', onLeaveRoomRequest);
        this.events.once('shutdown', () => EventBus.off('leave-room-request', onLeaveRoomRequest));

        const onEnterOnlineWorldRequest = () =>
        {
            if (this.inRoom && this.atComputer && !this.transitioning && !this.inOnlineWorld) this.enterOnlineWorld();
        };

        EventBus.on('enter-online-world-request', onEnterOnlineWorldRequest);
        this.events.once('shutdown', () => EventBus.off('enter-online-world-request', onEnterOnlineWorldRequest));

        const onLeaveOnlineWorldRequest = () =>
        {
            if (this.inOnlineWorld && !this.transitioning) this.leaveOnlineWorld();
        };

        EventBus.on('leave-online-world-request', onLeaveOnlineWorldRequest);
        this.events.once('shutdown', () => EventBus.off('leave-online-world-request', onLeaveOnlineWorldRequest));

        EventBus.emit('room-state', this.inRoom);
        EventBus.emit('computer-zone', this.atComputer);
    }

    // Outside: 1x, in the house: 3x, in the classroom: 2x.
    private characterScaleMultiplier ()
    {
        if (this.inClass) return CLASS_CHARACTER_SCALE_MULTIPLIER;
        return this.inRoom ? ROOM_CHARACTER_SCALE_MULTIPLIER : 1;
    }

    private applyCharacterScale ()
    {
        const targetHeight = TARGET_CHARACTER_HEIGHT * this.characterScaleMultiplier();
        this.player.setScale(targetHeight / CONTENT_HEIGHT[this.character]);
    }

    private idleFrame ()
    {
        return this.facing === 'down' ? 0 : this.facing === 'up' ? 4 : 8;
    }

    private boxContainsScreenPoint (box: BorderBox, screenX: number, screenY: number)
    {
        const topLeft = this.toScreenCoords(box.x, box.y);
        const w = box.width * this.backgroundScale;
        const h = box.height * this.backgroundScale;
        return screenX >= topLeft.x && screenX <= topLeft.x + w
            && screenY >= topLeft.y && screenY <= topLeft.y + h;
    }

    private isInsideBorder (screenX: number, screenY: number)
    {
        return this.borders.some(border => this.boxContainsScreenPoint(border, screenX, screenY));
    }

    private canStandAt (x: number, y: number)
    {
        const footOffset = FOOT_OFFSET * this.characterScaleMultiplier();
        return !this.isInsideBorder(x, y + footOffset);
    }

    // Smooth transition: fade to black, swap the scene state, fade back in.
    // Movement is frozen while it runs so the player can't walk mid-fade.
    private transition (swap: () => void)
    {
        this.transitioning = true;
        this.setCatButton(false);
        this.player.anims.stop();
        this.player.setTexture(this.character, this.idleFrame());

        const cam = this.cameras.main;
        cam.once('camerafadeoutcomplete', () => {
            swap();
            cam.once('camerafadeincomplete', () => { this.transitioning = false; });
            cam.fadeIn(TRANSITION_MS, 0, 0, 0);
        });
        cam.fadeOut(TRANSITION_MS, 0, 0, 0);
    }

    private enterRoom ()
    {
        this.transition(() => this.applyEnterRoom());
    }

    private leaveRoom ()
    {
        this.transition(() => this.applyLeaveRoom());
    }

    private enterOnlineWorld ()
    {
        this.transition(() => this.applyEnterOnlineWorld());
    }

    private leaveOnlineWorld ()
    {
        this.transition(() => this.applyLeaveOnlineWorld());
    }

    private showMeow ()
    {
        this.tweens.killTweensOf(this.meowText);
        this.meowText
            .setPosition(this.player.x, this.player.y - this.player.displayHeight / 2 - 80)
            .setAlpha(1)
            .setVisible(true);
        this.tweens.add({
            targets: this.meowText,
            y: this.meowText.y - 24,
            alpha: 0,
            duration: 1200,
            ease: 'Quad.easeOut',
            onComplete: () => this.meowText.setVisible(false)
        });
    }

    private characterLabel ()
    {
        return CHARACTERS.find(c => c.id === this.character)?.label ?? this.character;
    }

    // Full-screen story picture, shown once each time the player steps into the rampa zone.
    // An optional dialog payload drives the HTML dialog box overlaid on top of it.
    private openStoryImage (key: string, dialog?: { speaker: string, text: string })
    {
        if (this.storyImage) return;

        const { width, height } = this.scale;
        const backdrop = this.add.rectangle(width / 2, height / 2, width, height, 0x000000, 0.75);
        const image = this.add.image(width / 2, height / 2, key);
        image.setDisplaySize(width, height);

        this.storyImage = this.add.container(0, 0, [backdrop, image]).setDepth(900);
        this.storyImageSprite = image;
        this.dedaStarted = false;
        backdrop.setInteractive();
        backdrop.on('pointerdown', () => this.advanceStory());

        this.player.anims.stop();
        this.player.setTexture(this.character, this.idleFrame());

        if (dialog)
        {
            EventBus.emit('story-dialog-state', {
                open: true,
                speaker: dialog.speaker,
                text: dialog.text,
                character: this.character
            });
        }
        this.setCatButton(false);
    }

    // Click/Esc/Enter/Space while the story picture is up: dismiss the
    // dialog and kick off the grandfather reveal. Once that cycle has
    // started it runs to completion on its own timers — further presses
    // are ignored so an eager click can't skip past deda3.
    private advanceStory ()
    {
        if (!this.storyImage || this.dedaStarted) return;

        this.dedaStarted = true;
        EventBus.emit('story-dialog-state', { open: false });
        this.playDedaFrame(0);
    }

    private readonly dedaKeys = ['deda1', 'deda2', 'deda3'];

    private playDedaFrame (index: number)
    {
        if (!this.storyImageSprite) return;

        this.storyImageSprite.setTexture(this.dedaKeys[index]);
        // Each deda picture has different native dimensions, so the
        // full-screen scale from the previous texture doesn't carry over.
        this.storyImageSprite.setDisplaySize(this.scale.width, this.scale.height);

        if (index === 1)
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

        this.dedaTimer = this.time.delayedCall(750, () => {
            if (index < this.dedaKeys.length - 1) this.playDedaFrame(index + 1);
            else this.closeStoryImage();
        });
    }

    private closeStoryImage ()
    {
        this.dedaTimer?.remove();
        this.dedaTimer = undefined;
        this.dedaStarted = false;

        if (!this.storyImage) return;

        this.storyImage?.destroy();
        this.storyImage = undefined;
        this.storyImageSprite = undefined;
        EventBus.emit('story-dialog-state', { open: false });
    }

    private updateRampa ()
    {
        const atRampa = !this.inRoom
            && this.rampaZones.some(zone => this.boxContainsScreenPoint(zone, this.player.x, this.player.y + FOOT_OFFSET));

        if (atRampa && !this.atRampa)
        {
            this.openStoryImage('playground-bench', {
                speaker: this.characterLabel(),
                text: 'Zde bude text dialogu...'
            });
        }
        this.atRampa = atRampa;
    }

    private updatePetButton ()
    {
        const atCat = this.inRoom && !this.inClass
            && this.catZones.some(zone => this.boxContainsScreenPoint(zone, this.player.x, this.player.y));

        this.setCatButton(atCat);
    }

    // Tell the HTML button where to float (just above the player's head) and whether to show.
    private setCatButton (visible: boolean)
    {
        if (!visible && !this.catButtonShown) return;
        this.catButtonShown = visible;
        EventBus.emit('cat-zone', {
            visible,
            x: this.player.x,
            y: this.player.y - this.player.displayHeight / 2
        });
    }

    private enterClass ()
    {
        this.transition(() => this.applyEnterClass());
    }

    private applyEnterClass ()
    {
        this.inClass = true;
        this.inRoom = true;
        this.background.setTexture('class-background');
        this.backgroundScale = Math.max(this.scale.width / this.background.width, this.scale.height / this.background.height);
        this.background.setScale(this.backgroundScale);
        this.borders = [];
        this.player.setPosition(this.scale.width / 2, this.scale.height * 0.75);
        this.applyCharacterScale();
        EventBus.emit('room-state', true);
    }

    private applyEnterRoom ()
    {
        this.inRoom = true;
        this.background.setTexture('room-background');
        this.backgroundScale = Math.max(this.scale.width / this.background.width, this.scale.height / this.background.height);
        this.background.setScale(this.backgroundScale);
        this.borders = this.house1Borders;
        this.player.setPosition(this.scale.width / 2, this.scale.height * 0.75);
        this.applyCharacterScale();
        EventBus.emit('room-state', true);
    }

    private applyLeaveRoom ()
    {
        const exitBox = this.inClass ? this.classEntry : this.roomTrigger;
        this.inClass = false;
        this.inRoom = false;
        this.background.setTexture('background');
        this.backgroundScale = Math.max(this.scale.width / this.background.width, this.scale.height / this.background.height);
        this.background.setScale(this.backgroundScale);
        this.borders = this.mainBorders;

        // Step back out just below the door so the trigger doesn't fire again immediately.
        const exitPoint = this.toScreenCoords(
            exitBox.x + exitBox.width / 2,
            exitBox.y + exitBox.height + 20
        );
        this.player.setPosition(exitPoint.x, exitPoint.y);

        this.applyCharacterScale();
        EventBus.emit('room-state', false);

        this.atComputer = false;
        EventBus.emit('computer-zone', false);
    }

    private applyEnterOnlineWorld ()
    {
        this.inOnlineWorld = true;
        this.player.setVisible(false);
        this.background.setTexture('internet-background');
        this.backgroundScale = Math.max(this.scale.width / this.background.width, this.scale.height / this.background.height);
        this.background.setScale(this.backgroundScale);
        EventBus.emit('computer-zone', false);
        EventBus.emit('online-world-state', true);
    }

    private applyLeaveOnlineWorld ()
    {
        this.inOnlineWorld = false;
        this.player.setVisible(true);
        this.background.setTexture('room-background');
        this.backgroundScale = Math.max(this.scale.width / this.background.width, this.scale.height / this.background.height);
        this.background.setScale(this.backgroundScale);
        EventBus.emit('online-world-state', false);
        EventBus.emit('computer-zone', this.atComputer);
    }

    // Screen/world coordinates -> pixel coordinates in the original,
    // un-scaled background image (so exported boxes don't depend on the
    // game canvas resolution).
    private toImageCoords (x: number, y: number)
    {
        return {
            x: (x - this.background.x) / this.backgroundScale + this.background.width / 2,
            y: (y - this.background.y) / this.backgroundScale + this.background.height / 2
        };
    }

    private toScreenCoords (x: number, y: number)
    {
        return {
            x: (x - this.background.width / 2) * this.backgroundScale + this.background.x,
            y: (y - this.background.height / 2) * this.backgroundScale + this.background.y
        };
    }

    // Drawing in normal debug mode edits the scene's live colliders directly;
    // Shift+B instead opens an empty scratch layer (background stays visible,
    // only the box set resets) so you can sketch new boxes without existing
    // ones in the way, with its own separate export.
    private activeDebugBorders ()
    {
        return this.debugTarget === 'clean' ? this.cleanBorders : this.borders;
    }

    private toggleDebugMode ()
    {
        if (this.debugMode)
        {
            this.exitDebugMode();
            return;
        }

        this.debugMode = true;
        this.debugTarget = 'live';
        this.dragStart = null;
        this.debugLabel.setVisible(true);
        this.debugLabel.setText('DEBUG — drag: new box  Z: undo  X: export borders.txt  B: exit');
        this.renderDebug();
    }

    private enterCleanLayer ()
    {
        this.debugMode = true;
        this.debugTarget = 'clean';
        this.cleanBorders = [];
        this.dragStart = null;
        this.debugLabel.setVisible(true);
        this.debugLabel.setText('DEBUG (clean layer) — drag: new box  Z: undo  X: export clean_layer.txt  B: exit');
        this.renderDebug();
    }

    private exitDebugMode ()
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

        const topLeft = this.toImageCoords(Math.min(start.x, end.x), Math.min(start.y, end.y));

        this.activeDebugBorders().push({
            x: Math.round(topLeft.x),
            y: Math.round(topLeft.y),
            width: Math.round(screenW / this.backgroundScale),
            height: Math.round(screenH / this.backgroundScale)
        });
    }

    private undoLastBorder ()
    {
        this.activeDebugBorders().pop();
        this.renderDebug();
    }

    private exportBorders ()
    {
        const content = this.activeDebugBorders().map(b => `${b.x},${b.y},${b.width},${b.height}`).join('\n');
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
    private renderDebug (previewX?: number, previewY?: number)
    {
        this.debugGraphics.clear();
        if (!this.debugMode) return;

        this.debugGraphics.lineStyle(2, 0x00ff88, 1);
        this.debugGraphics.fillStyle(0x00ff88, 0.15);

        for (const border of this.activeDebugBorders())
        {
            const topLeft = this.toScreenCoords(border.x, border.y);
            const w = border.width * this.backgroundScale;
            const h = border.height * this.backgroundScale;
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

    update (_time: number, delta: number)
    {
        if (this.debugMode || this.transitioning || this.inOnlineWorld || this.storyImage) return;

        const dt = delta / 1000;
        let dx = 0;
        let dy = 0;

        if (this.keys.A.isDown) dx -= 1;
        if (this.keys.D.isDown) dx += 1;
        if (this.keys.W.isDown) dy -= 1;
        if (this.keys.S.isDown) dy += 1;

        const inputActive = dx !== 0 || dy !== 0;
        let moved = false;

        if (inputActive)
        {
            const length = Math.sqrt(dx * dx + dy * dy);
            dx /= length;
            dy /= length;

            const halfW = this.player.displayWidth / 2;
            const halfH = this.player.displayHeight / 2;

            if (dx !== 0)
            {
                const nextX = clamp(this.player.x + dx * SPEED * dt, halfW, this.scale.width - halfW);
                if (this.canStandAt(nextX, this.player.y))
                {
                    this.player.x = nextX;
                    moved = true;
                }
            }

            if (dy !== 0)
            {
                const nextY = clamp(this.player.y + dy * SPEED * dt, halfH, this.scale.height - halfH);
                if (this.canStandAt(this.player.x, nextY))
                {
                    this.player.y = nextY;
                    moved = true;
                }
            }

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
        }

        if (moved)
        {
            this.player.play(`${this.character}-walk-${this.facing}`, true);
        }
        else
        {
            this.player.anims.stop();
            this.player.setTexture(this.character, this.idleFrame());
        }

        if (!this.inRoom && this.boxContainsScreenPoint(this.roomTrigger, this.player.x, this.player.y + FOOT_OFFSET))
        {
            this.enterRoom();
        }
        else if (!this.inRoom && this.classEntry && this.boxContainsScreenPoint(this.classEntry, this.player.x, this.player.y + FOOT_OFFSET))
        {
            this.enterClass();
        }

        if (this.inRoom && !this.inClass)
        {
            const atComputer = this.spaceEntres.some(zone => this.boxContainsScreenPoint(zone, this.player.x, this.player.y));
            if (atComputer !== this.atComputer)
            {
                this.atComputer = atComputer;
                EventBus.emit('computer-zone', atComputer);
            }
        }

        this.updateRampa();
        this.updatePetButton();
    }
}
