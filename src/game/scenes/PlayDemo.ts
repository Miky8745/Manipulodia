import { Scene } from 'phaser';
import backgroundUrl from '../../sprites/environments/main.jpg';
import roomBackgroundUrl from '../../sprites/environments/room.jpg';
import treeBackgroundUrl from '/src/sprites/environments/house_on_tree.png';
import penBackgroundUrl from '/src/sprites/environments/kralikarna.jpg';
import mazeBackgroundUrl from '/src/sprites/environments/labyrint.jpg';
import classBackgroundUrl from '../../sprites/environments/class.jpg';
import hackMainUrl from '/src/sprites/story/hack/hack-main.png';
import internetBackgroundUrl from '../../sprites/environments/internet.jpg';
import { CHARACTERS } from '../../lib/characters';
import { EventBus } from '../EventBus';
import {
    Character,
    CONTENT_HEIGHT,
    createCharacterAnimations,
    initialCharacter,
    preloadCharacterSheets
} from './playdemo/characterSheets';
import { withBase } from '../../lib/basePath';
import { BorderBox, loadSceneBorders } from './playdemo/borders';
import { DebugBorderTool } from './playdemo/debugTool';
import { preloadStoryImages, StorySequence } from './playdemo/storySequence';
import { CatInteraction } from './playdemo/catInteraction';
import { NpcManager } from './playdemo/npcs';
import { MomChat, MOM_TEXTURE, MOM_TEXTURE_URL, MOM_FRAME } from './playdemo/momChat';
import { TreeCats, preloadTreeCats } from './playdemo/treeCats';
import { MazeStory, preloadMazeStory } from './playdemo/mazeStory';
import { IntroStory, preloadIntroStory } from './playdemo/introStory';
import { SECTIONS, GAMEMODE_KEY, type Section } from '../../ai/sections';
import type { TaskId } from '../../ai/progress';
import { HayStory, preloadHayStory } from './playdemo/hayStory';
import { PenRabbits, preloadPenRabbits } from './playdemo/penRabbits';
import { Babka, BABKA_TEXTURE, BABKA_TEXTURE_URL, BABKA_FRAME_WIDTH, BABKA_FRAME_HEIGHT } from './playdemo/babka';
import { Strejda, STREJDA_TEXTURE, STREJDA_TEXTURE_URL, STREJDA_FRAME_WIDTH, STREJDA_FRAME_HEIGHT } from './playdemo/strejda';
import { Bully, BULLY_TEXTURE, BULLY_TEXTURE_URL, BULLY_FRAME_WIDTH, BULLY_FRAME_HEIGHT } from './playdemo/bully';
import { unreadSmsCount, isHacked, currentNick, playerGender } from '../smsBridge';
import { miniDone, isTaskDone } from './progressBridge';

const CAPTURED_KEYS = 'W,A,S,D';

const SPEED = 220;
const TARGET_CHARACTER_HEIGHT = 56;
const FOOT_OFFSET = TARGET_CHARACTER_HEIGHT * 0.4;
const ROOM_CHARACTER_SCALE_MULTIPLIER = 3;
const CLASS_CHARACTER_SCALE_MULTIPLIER = 2;
const TREE_CHARACTER_SCALE_MULTIPLIER = 3;
// The bench at the top of the maze (picture pixels): reaching it marks it as visited (its "!" disappears).
// The walkable top-right corner of the maze path (right of the bench): the top strip meets the right-hand corridor.
// The hay in the rabbit hutch, where granny's scene starts (picture pixels).
const HAY_BOX: BorderBox = { x: 1020, y: 320, width: 680, height: 540 };
const MAZE_BENCH: BorderBox = { x: 1540, y: 53, width: 160, height: 150 };
const AREA_CHARACTER_SCALE_MULTIPLIER = 3;   // the pen
const MAZE_CHARACTER_SCALE_MULTIPLIER = 2;
const TRANSITION_MS = 350;

type Facing = 'down' | 'up' | 'left';

function clamp (value: number, min: number, max: number)
{
    return Math.min(Math.max(value, min), max);
}

export class PlayDemo extends Scene
{
    private player!: Phaser.GameObjects.Sprite;
    private background!: Phaser.GameObjects.Image;
    private backgroundScale = 1;
    private cursors!: { left: Phaser.Input.Keyboard.Key, right: Phaser.Input.Keyboard.Key, up: Phaser.Input.Keyboard.Key, down: Phaser.Input.Keyboard.Key };   // the arrow keys move the player like W A S D
    private keys!: { W: Phaser.Input.Keyboard.Key, A: Phaser.Input.Keyboard.Key, S: Phaser.Input.Keyboard.Key, D: Phaser.Input.Keyboard.Key };
    // Fed by the on-screen joystick (TouchControls); combined with the WASD
    // keys in update() so touch is a drop-in alternative, not a separate path.
    private touchVector = { x: 0, y: 0 };
    // The closing sequence (Game completed! + narrator) freezes the player.
    private outroActive = false;
    private lastLocation = '';
    private lastMiniGame = false;
    // The red "!" over the place of the current story task (story mode only).
    private taskMarker?: Phaser.GameObjects.Text;
    private rampaZones: BorderBox[] = [];
    private classFlowerZones: BorderBox[] = [];
    private facing: Facing = 'down';
    private character: Character = initialCharacter();

    private inRoom = false;
    private transitioning = false;
    private atComputer = false;
    private atTreeEntry = false;
    private atPenEntry = false;
    private atMazeEntry = false;
    private inOnlineWorld = false;
    private onlineObjects: Phaser.GameObjects.GameObject[] = [];
    private roomTrigger!: BorderBox;
    private classEntry!: BorderBox;
    // The classroom reuses the "inside a room" state (inRoom stays true) and just swaps the picture.
    private inClass = false;
    private mainBorders: BorderBox[] = [];
    private house1Borders: BorderBox[] = [];
    private classBorders: BorderBox[] = [];
    private classExit: BorderBox[] = [];
    // The tree house reuses the "inside a room" state like the classroom: its own picture, borders, entry (the ladder) and exit.
    private inTree = false;
    private treeEntry!: BorderBox;
    private treeBorders: BorderBox[] = [];
    private treeExit: BorderBox[] = [];
    private treeTalk: BorderBox[] = [];
    private treeSpawn?: BorderBox;
    private penSpawn?: BorderBox;
    private atTreeTalk = false;
    // The rabbit hutch and the maze: like the classroom, entered by walking onto the entry spot; the player is 3x bigger inside.
    private area: 'pen' | 'maze' | null = null;
    private mazeSpawn?: BorderBox;
    private mazeNewTarget?: BorderBox;
    private penEntries: BorderBox[] = [];
    // The pen entry area the player is standing in / last used (the way back out leads below it).
    private penDoor?: BorderBox;
    private penBorders: BorderBox[] = [];
    private penExit: BorderBox[] = [];
    private mazeEntry!: BorderBox;
    private mazeBorders: BorderBox[] = [];
    private mazeExit: BorderBox[] = [];
    private spaceEntres: BorderBox[] = [];
    // Standing next to the bed opens the Snapchat mini task (button + Enter).
    private bedZones: BorderBox[] = [];
    private bedArea?: BorderBox;
    private bedButton?: Phaser.GameObjects.Container;
    private atBed = false;
    private borders: BorderBox[] = [];
    // The outside spawn box (spawn.txt), kept around for the "unstuck" button's main-map case.
    private mainSpawn?: BorderBox;

    private debugTool!: DebugBorderTool;
    private story!: StorySequence;
    private cat!: CatInteraction;
    private npcs!: NpcManager;
    private mom!: MomChat;
    private treeCats!: TreeCats;
    private penRabbits!: PenRabbits;
    private babka!: Babka;
    private strejda!: Strejda;
    private bully!: Bully;
    private hayStory!: HayStory;
    private mazeStory!: MazeStory;
    private introStory!: IntroStory;
    // Pixels the player still walks by itself after entering the maze; the intro window opens when it reaches 0.
    private introWalkLeft = 0;

    private walkingSound!: Phaser.Sound.BaseSound;
    // Drifts the walking sound's pitch up/down over time instead of a flat loop.
    private walkingPitch = 1;
    private walkingPitchTarget = 1;
    private walkingPitchRetargetAt = 0;

    // Jacking in/out of the internet: the same clip, played forwards going in and
    // backwards (a separately-built reversed AudioBuffer - Web Audio has no real
    // negative playbackRate) coming back out.
    private moveToDigitalSound!: Phaser.Sound.BaseSound;
    private moveToDigitalReverseSound!: Phaser.Sound.BaseSound;

    constructor ()
    {
        super('PlayDemo');
    }

    preload ()
    {
        this.load.image('background', backgroundUrl);
        this.load.image('room-background', roomBackgroundUrl);
        this.load.image('class-background', classBackgroundUrl);
        this.load.image('tree-background', treeBackgroundUrl);
        this.load.image('pen-background', penBackgroundUrl);
        this.load.image('maze-background', mazeBackgroundUrl);
        this.load.spritesheet(MOM_TEXTURE, MOM_TEXTURE_URL, { frameWidth: MOM_FRAME, frameHeight: MOM_FRAME });
        this.load.spritesheet(BABKA_TEXTURE, BABKA_TEXTURE_URL, { frameWidth: BABKA_FRAME_WIDTH, frameHeight: BABKA_FRAME_HEIGHT });
        this.load.spritesheet(STREJDA_TEXTURE, STREJDA_TEXTURE_URL, { frameWidth: STREJDA_FRAME_WIDTH, frameHeight: STREJDA_FRAME_HEIGHT });
        this.load.spritesheet(BULLY_TEXTURE, BULLY_TEXTURE_URL, { frameWidth: BULLY_FRAME_WIDTH, frameHeight: BULLY_FRAME_HEIGHT });
        preloadTreeCats(this);
        preloadPenRabbits(this);
        preloadHayStory(this);
        preloadMazeStory(this);
        preloadIntroStory(this);
        this.load.image('internet-background', internetBackgroundUrl);
        this.load.image('hack-main', hackMainUrl);
        this.load.audio('walking-sfx', withBase('/assets/sfx/walking.mp3'));
        this.load.audio('cat-sfx', withBase('/assets/sfx/cat.mp3'));
        this.load.audio('alza-sfx', withBase('/assets/sfx/alza.mp3'));
        this.load.audio('alza2-sfx', withBase('/assets/sfx/alza2.mp3'));
        this.load.audio('move-to-digital', withBase('/assets/sfx/move_to_digital.mp3'));
        preloadStoryImages(this);
        preloadCharacterSheets(this);
    }

    create ()
    {
        const { width, height } = this.scale;

        this.background = this.add.image(width / 2, height / 2, 'background').setDepth(-10);
        this.backgroundScale = Math.max(width / this.background.width, height / this.background.height);
        this.background.setScale(this.backgroundScale);

        const sceneBorders = loadSceneBorders();
        this.mainBorders = sceneBorders.main;
        this.borders = this.mainBorders;
        this.roomTrigger = sceneBorders.roomTrigger;
        this.classEntry = sceneBorders.classEntry;
        this.house1Borders = sceneBorders.house1;
        this.classBorders = sceneBorders.classIndoor;
        this.classExit = sceneBorders.classExit;
        this.treeEntry = sceneBorders.treeEntry;
        this.treeBorders = sceneBorders.treeIndoor;
        this.treeExit = sceneBorders.treeExit;
        this.treeTalk = sceneBorders.treeTalk;
        this.treeSpawn = sceneBorders.treeSpawn;
        this.penSpawn = sceneBorders.penSpawn;
        this.penEntries = sceneBorders.penEntries;
        this.mazeSpawn = sceneBorders.mazeSpawn;
        this.mazeNewTarget = sceneBorders.mazeNewTarget;
        this.penBorders = sceneBorders.penIndoor;
        this.penExit = sceneBorders.penExit;
        this.mazeEntry = sceneBorders.mazeEntry;
        this.mazeBorders = sceneBorders.mazeIndoor;
        this.mazeExit = sceneBorders.mazeExit;
        this.spaceEntres = sceneBorders.spaceEntres;
        this.bedZones = sceneBorders.bedZones;
        this.bedArea = sceneBorders.bedArea;

        createCharacterAnimations(this);

        this.player = this.add.sprite(width / 2, height / 2, this.character, 0);
        this.applyCharacterScale();

        this.walkingSound = this.sound.add('walking-sfx', { loop: true, volume: 0.5 });

        this.moveToDigitalSound = this.sound.add('move-to-digital');
        this.moveToDigitalReverseSound = this.sound.add(this.buildReversedAudio('move-to-digital', 'move-to-digital-reverse'));

        // Start in the spawn area (feet at its centre); the scene is created once per /play load.
        this.mainSpawn = sceneBorders.spawn;
        if (sceneBorders.spawn)
        {
            const spawn = this.toScreenCoords(
                sceneBorders.spawn.x + sceneBorders.spawn.width / 2,
                sceneBorders.spawn.y + sceneBorders.spawn.height / 2
            );
            this.player.setPosition(spawn.x, spawn.y - FOOT_OFFSET);
        }

        this.cat = new CatInteraction({
            scene: this,
            isInRoom: () => this.inRoom,
            isInClass: () => this.inClass || this.inTree || !!this.area,
            getPlayer: () => this.player,
            boxContainsScreenPoint: (box, x, y) => this.boxContainsScreenPoint(box, x, y),
            toScreenCoords: (x, y) => this.toScreenCoords(x, y)
        });
        this.cat.setCatZones(sceneBorders.catPetting);
        this.cat.setMeowArea(sceneBorders.meowArea);
        this.cat.create();

        // 1-3 street NPCs (never the player's own character) that wander the main map and pause in npc_street.txt areas.
        this.npcs = new NpcManager({
            scene: this,
            playerCharacter: this.character,
            stopAreas: sceneBorders.npcStreet,
            pathAreas: sceneBorders.npcPath,
            targetHeight: TARGET_CHARACTER_HEIGHT,
            footOffset: FOOT_OFFSET,
            // NPCs may only stand where the avatar could AND their feet are inside the cesta_pro_noc.txt path areas.
            canStandAt: (x, y) => this.canStandAt(x, y)
                && sceneBorders.npcPath.some(box => this.boxContainsScreenPoint(box, x, y + FOOT_OFFSET)),
            toScreenCoords: (x, y) => this.toScreenCoords(x, y),
            getPlayer: () => this.player
        });
        this.npcs.create();

        this.story = new StorySequence({
            scene: this,
            isInRoom: () => this.inRoom,
            isInClass: () => this.inClass,
            getFootOffset: () => FOOT_OFFSET * this.characterScaleMultiplier(),
            boxContainsScreenPoint: (box, x, y) => this.boxContainsScreenPoint(box, x, y),
            resetPlayerToIdle: () => {
                this.player.anims.stop();
                this.player.setTexture(this.character, this.idleFrame());
            },
            characterLabel: () => this.characterLabel(),
            characterId: () => this.character,
            setCatButtonVisible: visible => this.cat.setVisible(visible)
        });
        this.mom = new MomChat({
            bus: EventBus,
            playerGender: () => playerGender(),
            scene: this,
            getPlayer: () => this.player,
            toScreenCoords: (x, y) => this.toScreenCoords(x, y),
            characterLabel: () => this.characterLabel(),
            characterId: () => this.character,
            resetPlayerToIdle: () => {
                this.player.anims.stop();
                this.player.setTexture(this.character, this.idleFrame());
            }
        });
        this.treeCats = new TreeCats(this, (x, y) => this.toScreenCoords(x, y));
        this.hayStory = new HayStory(this, [HAY_BOX], (box, x, y) => this.boxContainsScreenPoint(box, x, y), () => this.characterLabel(), () => this.character);
        this.mazeStory = new MazeStory(this, () => this.characterLabel(), () => this.character, () => this.player);
        this.introStory = new IntroStory(this);
        this.penRabbits = new PenRabbits(this, (x, y) => this.toScreenCoords(x, y), () => this.backgroundScale);
        this.babka = new Babka(this, (x, y) => this.toScreenCoords(x, y), () => TARGET_CHARACTER_HEIGHT * AREA_CHARACTER_SCALE_MULTIPLIER);
        this.strejda = new Strejda(this, (x, y) => this.toScreenCoords(x, y), () => TARGET_CHARACTER_HEIGHT * MAZE_CHARACTER_SCALE_MULTIPLIER);
        this.bully = new Bully(this, (x, y) => this.toScreenCoords(x, y), () => TARGET_CHARACTER_HEIGHT * CLASS_CHARACTER_SCALE_MULTIPLIER);
        this.rampaZones = sceneBorders.rampa;
        this.classFlowerZones = sceneBorders.classFlower;
        this.story.parkLocked = () => !this.sectionPlayable('park');
        this.story.classLocked = () => !this.sectionPlayable('trida');
        this.story.setRampaZones(sceneBorders.rampa);
        this.story.setClassFlowerZones(sceneBorders.classFlower);

        this.debugTool = new DebugBorderTool({
            scene: this,
            getLiveBorders: () => this.borders,
            getBackgroundScale: () => this.backgroundScale,
            toImageCoords: (x, y) => this.toImageCoords(x, y),
            toScreenCoords: (x, y) => this.toScreenCoords(x, y)
        });
        this.debugTool.create();

        this.keys = this.input.keyboard!.addKeys('W,A,S,D') as typeof this.keys;
        // No key capture (2nd argument false): captured keys get preventDefault, which would stop the arrows moving the
        // text cursor and the space bar typing in the answer field of the dialogs.
        this.cursors = this.input.keyboard!.addKeys({ left: 'LEFT', right: 'RIGHT', up: 'UP', down: 'DOWN' }, false) as typeof this.cursors;

        for (const key of ['ESC', 'ENTER', 'SPACE'])
        {
            this.input.keyboard!.on(`keydown-${key}`, () => { this.hayStory.advance(); this.mazeStory.advance(); this.introStory.advance(); this.story.advance(); });
        }

        // Enter outside a story picture presses the on-screen button (enter the online world, pet the cat, leave...).
        this.input.keyboard!.on('keydown-ENTER', () => { if (!this.story.active && !this.introStory.active) EventBus.emit('hud-enter'); });

        // The on-screen "Pokračovat" button of the maze dialogs emits hud-enter as well.
        const onMazeContinue = () => { this.hayStory.advance(); this.mazeStory.advance(); this.introStory.advance(); };
        EventBus.on('hud-enter', onMazeContinue);
        this.events.once('shutdown', () => EventBus.off('hud-enter', onMazeContinue));

        this.introStory.start();

        const onOutro = (on: boolean) => { this.outroActive = on; };
        EventBus.on('player-freeze', onOutro);
        this.events.once('shutdown', () => EventBus.off('player-freeze', onOutro));

        const onTouchMove = (vector: { x: number, y: number }) => { this.touchVector = vector; };
        EventBus.on('touch-move', onTouchMove);
        this.events.once('shutdown', () => EventBus.off('touch-move', onTouchMove));

        // Any HTML text field (the story dialog's answer box, etc.) stealing
        // focus must suspend the game's own keyboard handling, or typing in
        // it would also move the player / trigger ESC-ENTER-SPACE shortcuts.
        const isTextInput = (el: Element | null) =>
            !!el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA');

        const onFocusChange = () =>
        {
            const keyboard = this.input.keyboard!;
            const focused = isTextInput(document.activeElement);
            keyboard.enabled = !focused;
            if (focused) keyboard.removeCapture(CAPTURED_KEYS);
            else keyboard.addCapture(CAPTURED_KEYS);
        };

        window.addEventListener('focusin', onFocusChange);
        window.addEventListener('focusout', onFocusChange);
        this.events.once('shutdown', () => {
            window.removeEventListener('focusin', onFocusChange);
            window.removeEventListener('focusout', onFocusChange);
        });

        const onLeaveRoomRequest = () =>
        {
            if (this.inRoom && !this.inClass && !this.inTree && !this.area && !this.transitioning) this.leaveRoom();
        };

        EventBus.on('leave-room-request', onLeaveRoomRequest);
        this.events.once('shutdown', () => EventBus.off('leave-room-request', onLeaveRoomRequest));

        // "Unstuck" button: teleport the player back to the spawn point of whichever
        // section they're currently in (same position each section's applyEnter* already
        // uses) without swapping background/borders — just in case they wedged themselves
        // into the collision geometry somewhere unreachable.
        const onUnstuckRequest = () =>
        {
            if (this.transitioning || this.inOnlineWorld) return;
            if (this.inClass)
            {
                this.player.setPosition(this.scale.width / 2, this.scale.height * 0.75);
            }
            else if (this.inTree)
            {
                const start = this.toScreenCoords(780, 640);
                this.player.setPosition(start.x, start.y - FOOT_OFFSET * TREE_CHARACTER_SCALE_MULTIPLIER);
            }
            else if (this.area)
            {
                const start = this.area === 'pen' ? this.toScreenCoords(920, 1030) : this.toScreenCoords(960, 1115);
                this.player.setPosition(start.x, start.y - FOOT_OFFSET * (this.area === 'maze' ? MAZE_CHARACTER_SCALE_MULTIPLIER : AREA_CHARACTER_SCALE_MULTIPLIER));
            }
            else if (this.inRoom)
            {
                this.player.setPosition(this.scale.width / 2, this.scale.height * 0.75);
            }
            else if (this.mainSpawn)
            {
                const spawn = this.toScreenCoords(
                    this.mainSpawn.x + this.mainSpawn.width / 2,
                    this.mainSpawn.y + this.mainSpawn.height / 2
                );
                this.player.setPosition(spawn.x, spawn.y - FOOT_OFFSET);
            }
            else return;
            this.applyCharacterScale();
        };
        EventBus.on('unstuck-request', onUnstuckRequest);
        this.events.once('shutdown', () => EventBus.off('unstuck-request', onUnstuckRequest));

        const onEnterOnlineWorldRequest = () =>
        {
            if (this.inRoom && this.atComputer && !this.transitioning && !this.inOnlineWorld) this.enterOnlineWorld();
        };

        EventBus.on('enter-online-world-request', onEnterOnlineWorldRequest);
        this.events.once('shutdown', () => EventBus.off('enter-online-world-request', onEnterOnlineWorldRequest));

        // The "Jít do stromového domu" button (shown at the tree entry area) is what enters the tree house.
        const onEnterTreeRequest = () =>
        {
            if (this.atTreeEntry && !this.inRoom && !this.transitioning) this.enterTree();
        };

        EventBus.on('enter-tree-request', onEnterTreeRequest);
        this.events.once('shutdown', () => EventBus.off('enter-tree-request', onEnterTreeRequest));

        const onTreeTalkRequest = () =>
        {
            if (!this.atTreeTalk || !this.inTree || this.transitioning) return;
            this.atTreeTalk = false;
            EventBus.emit('tree-talk-zone', false);
            this.mom.begin();
        };

        EventBus.on('tree-talk-request', onTreeTalkRequest);
        this.events.once('shutdown', () => EventBus.off('tree-talk-request', onTreeTalkRequest));

        const onEnterPenRequest = () =>
        {
            if (this.atPenEntry && !this.inRoom && !this.transitioning) this.enterArea('pen');
        };

        EventBus.on('enter-pen-request', onEnterPenRequest);
        this.events.once('shutdown', () => EventBus.off('enter-pen-request', onEnterPenRequest));

        const onEnterMazeRequest = () =>
        {
            if (this.atMazeEntry && !this.inRoom && !this.transitioning) this.enterArea('maze');
        };

        EventBus.on('enter-maze-request', onEnterMazeRequest);
        this.events.once('shutdown', () => EventBus.off('enter-maze-request', onEnterMazeRequest));

        const onLeaveOnlineWorldRequest = () =>
        {
            if (this.inOnlineWorld && !this.transitioning) this.leaveOnlineWorld();
        };

        EventBus.on('leave-online-world-request', onLeaveOnlineWorldRequest);
        this.events.once('shutdown', () => EventBus.off('leave-online-world-request', onLeaveOnlineWorldRequest));

        const onOpenSnapchat = () => { if (this.inRoom && this.atBed && !this.transitioning) window.location.href = withBase(`/snapchat?postava=${this.character}`); };
        EventBus.on('open-snapchat-request', onOpenSnapchat);
        this.events.once('shutdown', () => EventBus.off('open-snapchat-request', onOpenSnapchat));

        // Coming back from the Snapchat task (?bed=1): resume in the room, standing next to the bed.
        if (new URLSearchParams(window.location.search).get('bed') === '1')
        {
            this.applyEnterRoom();
            const spots = this.bedZones.map(z => this.toScreenCoords(z.x + z.width / 2, z.y + z.height / 2));
            const spot = spots.find(p => this.canStandAt(p.x, p.y)) ?? spots[0];
            if (spot) this.player.setPosition(spot.x, spot.y);
            this.atBed = true;
        }

        // Coming back from the Instagram page (?pc=1): resume straight on the internet screen,
        // standing at the computer, so "Zpět do domu" leaves the way a normal visit would.
        const pcParam = new URLSearchParams(window.location.search).get('pc');
        if (pcParam === '1' || pcParam === 'room')
        {
            this.applyEnterRoom();
            // First computer zone whose centre isn't blocked by furniture.
            const spots = this.spaceEntres.map(z => this.toScreenCoords(z.x + z.width / 2, z.y + z.height / 2));
            const spot = spots.find(p => this.canStandAt(p.x, p.y)) ?? spots[0];
            if (spot) this.player.setPosition(spot.x, spot.y);
            this.atComputer = true;
            // ?pc=room (back from the scam-link explanation): stay in the house, next to the computer, not in the PC menu.
            if (pcParam !== 'room') this.applyEnterOnlineWorld();
        }

        EventBus.emit('room-state', this.inRoom);
        EventBus.emit('computer-zone', this.atComputer && !this.inOnlineWorld);
        this.emitBedZone(this.atBed && this.inRoom && !this.inOnlineWorld);
    }

    // Outside: 1x, in the house: 3x, in the tree house: 3x, in the classroom: 2x.
    private characterScaleMultiplier ()
    {
        if (this.inClass) return CLASS_CHARACTER_SCALE_MULTIPLIER;
        if (this.inTree) return TREE_CHARACTER_SCALE_MULTIPLIER;
        if (this.area) return this.area === 'maze' ? MAZE_CHARACTER_SCALE_MULTIPLIER : AREA_CHARACTER_SCALE_MULTIPLIER;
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

    // Walking loop with a slowly drifting pitch: every ~0.4-1s pick a new target
    // playback rate in [0.85, 1.15] and ease towards it, so the pitch wanders
    // instead of jumping or staying flat.
    private updateWalkingSound (time: number)
    {
        if (!this.walkingSound.isPlaying) this.walkingSound.play();

        if (time >= this.walkingPitchRetargetAt)
        {
            this.walkingPitchTarget = 0.85 + Math.random() * 0.3;
            this.walkingPitchRetargetAt = time + 400 + Math.random() * 600;
        }

        this.walkingPitch += (this.walkingPitchTarget - this.walkingPitch) * 0.05;
        (this.walkingSound as Phaser.Sound.WebAudioSound).setRate(this.walkingPitch);
    }

    // Builds a reversed copy of an already-loaded clip's AudioBuffer and registers it in the
    // audio cache under a new key, so `this.sound.add(reverseKey)` plays it backwards - Web
    // Audio's playbackRate doesn't support reliable reverse playback, so the samples themselves
    // have to be flipped. Falls back to the forward key (HTML5 Audio has no buffer to flip).
    private buildReversedAudio (sourceKey: string, reverseKey: string): string
    {
        const manager = this.sound as Phaser.Sound.WebAudioSoundManager;
        const buffer: AudioBuffer | undefined = this.cache.audio.get(sourceKey);
        if (!buffer || !manager.context) return sourceKey;

        const reversed = manager.context.createBuffer(buffer.numberOfChannels, buffer.length, buffer.sampleRate);
        for (let channel = 0; channel < buffer.numberOfChannels; channel++)
        {
            const src = buffer.getChannelData(channel);
            const dst = reversed.getChannelData(channel);
            for (let i = 0; i < src.length; i++) dst[i] = src[src.length - 1 - i];
        }
        this.cache.audio.add(reverseKey, reversed);
        return reverseKey;
    }

    private characterLabel ()
    {
        // The player's own lines are labelled with the chosen nickname.
        return currentNick().trim() || (CHARACTERS.find(c => c.id === this.character)?.label ?? this.character);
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
        this.cat.setVisible(false);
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

    // Jacking into / out of the internet gets a "digital" transition instead of the plain fade:
    // a flash + shake kicks it off, cyan scanlines tear across the screen while zoomed in, then
    // it drops to a teal-black and swaps, unwinding the same way in reverse on the way back in.
    private transitionToInternet (swap: () => void, zoomingIn: boolean)
    {
        this.transitioning = true;
        this.cat.setVisible(false);
        this.player.anims.stop();
        this.player.setTexture(this.character, this.idleFrame());

        (zoomingIn ? this.moveToDigitalSound : this.moveToDigitalReverseSound).play();

        const cam = this.cameras.main;
        const cyan = 0x00ffe6;
        const w = this.scale.width;
        const h = this.scale.height;

        const randomBetween = (min: number, max: number) => min + Math.random() * (max - min);

        const scanlines = this.add.graphics().setDepth(1000).setScrollFactor(0);
        const drawScanlines = () => {
            scanlines.clear();
            for (let i = 0; i < 9; i++)
            {
                const y = randomBetween(0, h);
                const barH = randomBetween(2, 16);
                const xOffset = randomBetween(-60, 60);
                scanlines.fillStyle(cyan, randomBetween(0.12, 0.3));
                scanlines.fillRect(xOffset, y, w + 120, barH);
            }
        };
        const scanlineTimer = this.time.addEvent({ delay: 35, loop: true, callback: drawScanlines });

        cam.shake(260, 0.006);
        cam.flash(140, 0, 255, 230);
        cam.zoomTo(zoomingIn ? 1.35 : 1, 420, 'Sine.easeIn');

        this.time.delayedCall(220, () => cam.fadeOut(220, 0, 12, 14));

        cam.once('camerafadeoutcomplete', () => {
            swap();
            scanlineTimer.remove();
            scanlines.clear();
            cam.setZoom(zoomingIn ? 1.35 : 1);
            cam.zoomTo(1, 380, 'Sine.easeOut');
            cam.once('camerafadeincomplete', () => {
                this.transitioning = false;
                scanlines.destroy();
            });
            cam.fadeIn(260, 0, 12, 14);
        });
    }

    private enterRoom () { this.transition(() => this.applyEnterRoom()); }
    private leaveRoom () { this.transition(() => this.applyLeaveRoom()); }
    private enterClass () { this.transition(() => this.applyEnterClass()); }
    private enterArea (area: 'pen' | 'maze') { this.transition(() => this.applyEnterArea(area)); }
    private enterTree () { this.transition(() => this.applyEnterTree()); }
    private enterOnlineWorld () { this.transitionToInternet(() => this.applyEnterOnlineWorld(), true); }
    private leaveOnlineWorld () { this.transitionToInternet(() => this.applyLeaveOnlineWorld(), false); }

    private applyEnterClass ()
    {
        this.inClass = true;
        this.inRoom = true;
        this.background.setTexture('class-background');
        this.backgroundScale = Math.max(this.scale.width / this.background.width, this.scale.height / this.background.height);
        this.background.setScale(this.backgroundScale);
        this.borders = this.classBorders;
        this.player.setPosition(this.scale.width / 2, this.scale.height * 0.75);
        this.applyCharacterScale();
        this.bully.show();
        // No "Odejít" button in the classroom (it only listens to this event); exit via the exit area.
        EventBus.emit('room-state', false);
    }

    private applyEnterArea (area: 'pen' | 'maze')
    {
        this.area = area;
        this.inRoom = true;
        this.background.setTexture(area === 'pen' ? 'pen-background' : 'maze-background');
        this.backgroundScale = Math.max(this.scale.width / this.background.width, this.scale.height / this.background.height);
        this.background.setScale(this.backgroundScale);
        this.borders = area === 'pen' ? this.penBorders : this.mazeBorders;
        // Start just inside the gate, feet on the path.
        const start = area === 'pen' ? this.toScreenCoords(920, 1030) : this.toScreenCoords(960, 1115);
        this.player.setPosition(start.x, start.y - FOOT_OFFSET * (area === 'maze' ? MAZE_CHARACTER_SCALE_MULTIPLIER : AREA_CHARACTER_SCALE_MULTIPLIER));
        this.applyCharacterScale();
        if (area === 'pen') { this.penRabbits.show(); this.babka.show(); }
        if (area === 'maze') this.strejda.show();
        // Hide the "Vstoupit..." buttons: update() is paused during the intro walk and would never reset them.
        this.atMazeEntry = false;
        this.atPenEntry = false;
        EventBus.emit('maze-zone', false);
        EventBus.emit('pen-zone', false);
        if (area === 'maze' && !miniDone('lavicka') && this.sectionPlayable('labyrint')) this.introWalkLeft = 160;
        EventBus.emit('room-state', false);
    }

    private applyEnterTree ()
    {
        this.inTree = true;
        this.inRoom = true;
        this.background.setTexture('tree-background');
        this.backgroundScale = Math.max(this.scale.width / this.background.width, this.scale.height / this.background.height);
        this.background.setScale(this.backgroundScale);
        this.borders = this.treeBorders;
        // Start on the rug in the middle of the floor (feet there), well away from the ladder exit.
        const start = this.toScreenCoords(780, 640);
        this.player.setPosition(start.x, start.y - FOOT_OFFSET * TREE_CHARACTER_SCALE_MULTIPLIER);
        this.applyCharacterScale();
        this.mom.show();
        this.treeCats.show();
        // No "Opustit dům" button here: the way out is down the ladder.
        EventBus.emit('room-state', false);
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
        const fromTree = this.inTree;
        const fromArea = this.area;
        this.area = null;
        this.mom.hide();
        this.treeCats.hide();
        this.penRabbits.hide();
        this.babka.hide();
        this.strejda.hide();
        this.bully.hide();
        this.player.setDepth(0);
        this.inClass = false;
        this.inTree = false;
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
        if (fromTree)
        {
            // Back outside: in the middle of the tree_spawn area (fallback: the foot of the ladder).
            const spawn = this.treeSpawn;
            const foot = spawn
                ? this.toScreenCoords(spawn.x + spawn.width / 2, spawn.y + spawn.height / 2)
                : this.toScreenCoords(this.treeEntry.x + this.treeEntry.width / 2, this.treeEntry.y + this.treeEntry.height + 40);
            this.player.setPosition(foot.x, foot.y - FOOT_OFFSET);
        }

        if (fromArea)
        {
            // Pen: just below the entry used; maze: in the middle of the maze_spawn area.
            const spawn = fromArea === 'pen' ? this.penSpawn : this.mazeSpawn;
            const door = fromArea === 'pen' ? (this.penDoor ?? this.penEntries[0]) : this.mazeEntry;
            const out = spawn
                ? this.toScreenCoords(spawn.x + spawn.width / 2, spawn.y + spawn.height / 2)
                : this.toScreenCoords(door.x + door.width / 2, door.y + door.height + (fromArea === 'pen' ? 12 : 20));
            this.player.setPosition(out.x, out.y - FOOT_OFFSET);
        }

        this.applyCharacterScale();
        EventBus.emit('room-state', false);

        this.atComputer = false;
        EventBus.emit('computer-zone', false);
        this.atBed = false;
        this.emitBedZone(false);
    }

    private applyEnterOnlineWorld ()
    {
        this.inOnlineWorld = true;
        this.player.setVisible(false);
        this.background.setTexture('internet-background');
        this.backgroundScale = Math.max(this.scale.width / this.background.width, this.scale.height / this.background.height);
        this.background.setScale(this.backgroundScale);
        EventBus.emit('computer-zone', false);
        this.emitBedZone(false);
        EventBus.emit('online-world-state', true);
        if (isHacked()) this.showHackScreen();
        else this.createOnlineHotspots();
    }

    // The PC was hacked (fake prize link): the whole screen is the lock screen, no app can be opened.
    private showHackScreen ()
    {
        this.destroyOnlineHotspots();
        const { width, height } = this.scale;
        const screen = this.add.image(width / 2, height / 2, 'hack-main').setDepth(100);
        screen.setScale(Math.max(width / screen.width, height / screen.height));
        this.onlineObjects.push(screen);
    }

    // Clickable app tiles (icon + label) in internet.jpg, in original image pixels. Every app is its own
    // page (/instagram, /whatsapp, ...); the avatar is passed along so the app knows who is playing.
    private createOnlineHotspots ()
    {
        this.destroyOnlineHotspots();
        const open = (app: string) => () => { window.location.href = withBase(`/${app}?postava=${this.character}`); };

        // 3x3 grid of the internet.jpg desktop: column x = 365 / 562 / 758, row y = 174 / 370 / 566.
        const apps: [string, number, number][] = [
            ['sms', 365, 174], ['instagram', 562, 174], ['tiktok', 758, 174],
            ['youtube', 365, 370], ['facebook', 562, 370], ['whatsapp', 758, 370],
            ['games', 365, 566], ['music', 562, 566], ['photos', 758, 566]
        ];
        const tiles = apps.map(([app, x, y]) => this.addTileHotspot({ x, y, width: 141, height: 185 }, open(app)));
        const sms = tiles[0];

        // The Google bar (logo + search field) at the top of internet.jpg opens the search page.
        this.addTileHotspot({ x: 154, y: 48, width: 967, height: 80 }, open('google'));

        // Red badge with the number of unread SMS on the Chat tile.
        const unread = unreadSmsCount();
        if (unread > 0)
        {
            const radius = Math.max(10, 14 * this.backgroundScale);
            const cx = sms.x + sms.width / 2 - radius * 0.4;
            const cy = sms.y - sms.height / 2 + radius * 0.4;
            const badge = this.add.circle(cx, cy, radius, 0xff3040).setStrokeStyle(2, 0xffffff).setDepth(51);
            const label = this.add.text(cx, cy, String(unread), { fontSize: `${Math.round(radius * 1.1)}px`, color: '#ffffff', fontStyle: 'bold' })
                .setOrigin(0.5).setDepth(52);
            this.onlineObjects.push(badge, label);
        }
    }

    private addTileHotspot (tile: BorderBox, onClick: () => void)
    {
        const topLeft = this.toScreenCoords(tile.x, tile.y);
        const w = tile.width * this.backgroundScale;
        const h = tile.height * this.backgroundScale;

        const zone = this.add.rectangle(topLeft.x + w / 2, topLeft.y + h / 2, w, h, 0xffffff, 0)
            .setDepth(50)
            .setInteractive({ useHandCursor: true });
        zone.on('pointerover', () => zone.setFillStyle(0xffffff, 0.18));
        zone.on('pointerout', () => zone.setFillStyle(0xffffff, 0));
        zone.on('pointerdown', onClick);
        this.onlineObjects.push(zone);
        return zone;
    }

    private destroyOnlineHotspots ()
    {
        for (const object of this.onlineObjects) object.destroy();
        this.onlineObjects = [];
    }

    private applyLeaveOnlineWorld ()
    {
        this.inOnlineWorld = false;
        this.destroyOnlineHotspots();
        this.player.setVisible(true);
        this.background.setTexture('room-background');
        this.backgroundScale = Math.max(this.scale.width / this.background.width, this.scale.height / this.background.height);
        this.background.setScale(this.backgroundScale);
        EventBus.emit('online-world-state', false);
        EventBus.emit('computer-zone', this.atComputer);
        this.emitBedZone(this.atBed);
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

    // The "Otevřít Snapchat" button lives in the scene (depth -5: above the background, below the avatar), so the
    // avatar is never covered by it. The hidden DOM button in BedButton only routes the Enter key.
    private emitBedZone (visible: boolean)
    {
        this.bedButton?.destroy();
        this.bedButton = undefined;
        if (visible && this.bedArea)
        {
            const a = this.bedArea;
            const c = this.toScreenCoords(a.x + a.width / 2, a.y + a.height / 2);
            // Slightly larger than the area, like the other HUD buttons: dark glass panel + lighter button inside it.
            const w = a.width * this.backgroundScale * 1.2;
            const h = a.height * this.backgroundScale * 1.2;
            const pad = Math.round(h * 0.13);
            const steppedRect = (g: Phaser.GameObjects.Graphics, x: number, y: number, rw: number, rh: number, n: number) =>
            {
                const r = x + rw, bt = y + rh;
                g.beginPath();
                g.moveTo(x, y + 2 * n); g.lineTo(x, y + n); g.lineTo(x + n, y + n); g.lineTo(x + n, y); g.lineTo(x + 2 * n, y);
                g.lineTo(r - 2 * n, y); g.lineTo(r - n, y); g.lineTo(r - n, y + n); g.lineTo(r, y + n); g.lineTo(r, y + 2 * n);
                g.lineTo(r, bt - 2 * n); g.lineTo(r, bt - n); g.lineTo(r - n, bt - n); g.lineTo(r - n, bt); g.lineTo(r - 2 * n, bt);
                g.lineTo(x + 2 * n, bt); g.lineTo(x + n, bt); g.lineTo(x + n, bt - n); g.lineTo(x, bt - n); g.lineTo(x, bt - 2 * n);
                g.closePath();
            };
            const g = this.add.graphics();
            steppedRect(g, -w / 2 + 3, -h / 2 + 3, w, h, 5);   // hard drop shadow
            g.fillStyle(0x2f9bc9, 1).fillPath();
            steppedRect(g, -w / 2, -h / 2, w, h, 5);           // dark glass panel
            g.fillStyle(0x061c2c, 0.85).fillPath();
            g.lineStyle(2, 0x7fd8ff, 0.6).strokePath();
            const bw = w - 2 * pad, bh = h - 2 * pad;
            const btn = this.add.graphics();
            const draw = (alpha: number) =>
            {
                btn.clear();
                steppedRect(btn, -bw / 2, -bh / 2, bw, bh, 5);
                btn.fillStyle(0x7fd8ff, alpha).fillPath();
            };
            draw(0.38);
            const label = this.add.text(0, 0, 'Otevřít Snapchat', {
                fontFamily: '"Press Start 2P", monospace',
                fontSize: `${Math.max(9, Math.round(bh * 0.2))}px`,
                color: '#e8fbff',
                align: 'center',
                lineSpacing: 6,
                wordWrap: { width: bw - 16 }
            }).setOrigin(0.5).setShadow(0, 0, '#7fd8ff', 8, false, true);
            const hit = this.add.rectangle(0, 0, bw, bh, 0xffffff, 0.001)
                .setInteractive({ useHandCursor: true })
                .on('pointerover', () => draw(0.52))
                .on('pointerout', () => draw(0.38))
                .on('pointerup', () => EventBus.emit('open-snapchat-request'));
            this.bedButton = this.add.container(c.x, c.y, [g, btn, label, hit]).setDepth(-5);
        }
        EventBus.emit('bed-zone', visible);
    }

    // Whether a story section counts as finished. The online questline special-cases itself (see
    // GameCompleteModal's internetDone): "odkaz" (the scam link) doesn't have to be done too - a player
    // who never falls for it would otherwise never finish the section - and getting hacked ends it on
    // its own regardless of whether all three chats (Eliška, the contest, Marek) had a clear outcome yet.
    private sectionDone (s: Section)
    {
        const chatIds: TaskId[] = ['ig-eliska', 'ig-soutez', 'ig-marek'];
        return s.id === 'internet' ? chatIds.every(isTaskDone) || isHacked() : s.ids.every(isTaskDone);
    }

    // Story mode: a finished section can't be entered again.
    private sectionLocked (id: string)
    {
        let story = false;
        try { story = localStorage.getItem(GAMEMODE_KEY) === 'pribehovka'; } catch { /* storage blocked */ }
        const section = SECTIONS.find(s => s.id === id);
        return story && !!section && this.sectionDone(section);
    }

    // Story mode: the sections run one after another. A section is playable once every earlier one is finished (and it isn't finished
    // itself); the player may walk into the rooms any time, but the section inside only starts in its turn. Free play: always playable.
    private sectionPlayable (id: string)
    {
        let story = false;
        try { story = localStorage.getItem(GAMEMODE_KEY) === 'pribehovka'; } catch { /* storage blocked */ }
        if (!story) return true;
        const index = SECTIONS.findIndex(s => s.id === id);
        return index >= 0 && SECTIONS.slice(0, index).every(s => this.sectionDone(s)) && !this.sectionLocked(id);
    }

    // Where the "!" of the current task stands: at the place of the task, or at the door / gate leading to it.
    private taskMarkerTarget (): BorderBox | undefined
    {
        const current = SECTIONS.find(s => !this.sectionDone(s));
        if (!current) return undefined;
        const outside = !this.inRoom && !this.area;
        const inHouse = this.inRoom && !this.inClass && !this.inTree && !this.area && !this.inOnlineWorld;
        switch (current.id)
        {
            case 'labyrint': return this.area === 'maze' ? MAZE_BENCH : outside ? this.mazeEntry : undefined;
            case 'park': return outside ? this.rampaZones[0] : undefined;
            case 'trida': return this.inClass ? this.classFlowerZones[0] : outside ? this.classEntry : undefined;
            case 'strom': return this.inTree ? this.treeTalk[0] : outside ? this.treeEntry : undefined;
            case 'kralikarna': return this.area === 'pen' ? HAY_BOX : outside ? this.penEntries[0] : undefined;
            case 'snap': return inHouse ? this.bedZones[0] : outside ? this.roomTrigger : undefined;
            case 'internet': return inHouse ? this.spaceEntres[0] : outside ? this.roomTrigger : undefined;
            default: return undefined;
        }
    }

    private updateTaskMarker (hidden: boolean)
    {
        let on = false;
        try { on = localStorage.getItem(GAMEMODE_KEY) === 'pribehovka'; } catch { /* storage blocked */ }
        const target = on && !hidden && !this.outroActive && !this.transitioning && !this.introStory.active ? this.taskMarkerTarget() : undefined;
        if (!target) { this.taskMarker?.setVisible(false); return; }
        if (!this.taskMarker)
        {
            this.taskMarker = this.add.text(0, 0, '!', { fontFamily: '"Press Start 2P", monospace', fontSize: '44px', color: '#ffffff', backgroundColor: '#540D1B', padding: { x: 12, y: 8 }, stroke: '#000000', strokeThickness: 4 })
                .setOrigin(0.5, 1).setDepth(500);
        }
        const p = this.toScreenCoords(target.x + target.width / 2, target.y);
        // The marker of the park section stands 10 px lower, the one of the maze 30 px lower.
        const currentId = SECTIONS.find(sec => !this.sectionDone(sec))?.id;
        const lower = currentId === 'park' ? 10 : 0;
        // In the maze the marker stands to the left of the uncle, its bottom at his feet (he is centred on the bench box).
        const inMaze = currentId === 'labyrint' && this.area === 'maze';
        const left = inMaze ? 70 : 0;
        const baseY = inMaze
            ? this.toScreenCoords(0, target.y + target.height / 2).y + TARGET_CHARACTER_HEIGHT * MAZE_CHARACTER_SCALE_MULTIPLIER / 2
            : p.y - 8 + lower + (currentId === 'labyrint' ? 30 : 0);
        this.taskMarker.setPosition(p.x - left, baseY - Math.abs(Math.sin(this.time.now / 260)) * 14).setVisible(true);
    }

    private toScreenCoords (x: number, y: number)
    {
        return {
            x: (x - this.background.width / 2) * this.backgroundScale + this.background.x,
            y: (y - this.background.height / 2) * this.backgroundScale + this.background.y
        };
    }

    update (_time: number, delta: number)
    {
        // NPCs live on the main map only; they keep walking during transitions but are hidden indoors / online.
        const outside = !this.inRoom && !this.inOnlineWorld;
        this.npcs.setActive(outside);
        if (outside && !this.debugTool.active) this.npcs.update(delta);

        // Where the player is (the story sections show their start / end pop-ups in the place of their task).
        const location = this.area === 'maze' ? 'maze' : this.area === 'pen' ? 'pen' : this.inTree ? 'tree' : this.inClass ? 'class' : this.inOnlineWorld || this.inTree || this.area ? 'other' : this.inRoom ? 'room' : 'outside';
        if (location !== this.lastLocation) { this.lastLocation = location; EventBus.emit('location', location); }
        // A mini-game / story scene is running: the task banner hides until it is over.
        const miniGame = this.story.active || this.mom.active || this.hayStory.active || this.mazeStory.active;
        if (miniGame !== this.lastMiniGame) { this.lastMiniGame = miniGame; EventBus.emit('minigame-active', miniGame); }
        this.updateTaskMarker(miniGame);

        if (this.debugTool.active || this.transitioning || this.inOnlineWorld || this.story.active || this.mom.active || this.hayStory.active || this.mazeStory.active || this.introStory.active || this.outroActive)
        {
            if (this.walkingSound.isPlaying) this.walkingSound.stop();
            return;
        }

        const dt = delta / 1000;
        let dx = 0;
        let dy = 0;

        if (this.introWalkLeft > 0)
        {
            const step = Math.min(SPEED * dt, this.introWalkLeft);
            const nextY = this.player.y - step;
            if (this.canStandAt(this.player.x, nextY))
            {
                this.player.y = nextY;
                this.introWalkLeft -= step;
                this.facing = 'up';
                this.player.setFlipX(false);
                this.player.play(`${this.character}-walk-up`, true);
                this.updateWalkingSound(_time);
            }
            else this.introWalkLeft = 0;
            if (this.introWalkLeft <= 0)
            {
                this.introWalkLeft = 0;
                this.player.anims.stop();
                this.player.setTexture(this.character, this.idleFrame());
                if (this.walkingSound.isPlaying) this.walkingSound.stop();
                this.mazeStory.intro();
            }
            return;
        }

        // W A S D has priority: the arrow keys count only while none of W A S D is held.
        const wasd = this.keys.A.isDown || this.keys.D.isDown || this.keys.W.isDown || this.keys.S.isDown;
        if (wasd)
        {
            if (this.keys.A.isDown) dx -= 1;
            if (this.keys.D.isDown) dx += 1;
            if (this.keys.W.isDown) dy -= 1;
            if (this.keys.S.isDown) dy += 1;
        }
        else
        {
            if (this.cursors.left.isDown) dx -= 1;
            if (this.cursors.right.isDown) dx += 1;
            if (this.cursors.up.isDown) dy -= 1;
            if (this.cursors.down.isDown) dy += 1;
        }

        dx += this.touchVector.x;
        dy += this.touchVector.y;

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
            this.updateWalkingSound(_time);
        }
        else
        {
            this.player.anims.stop();
            this.player.setTexture(this.character, this.idleFrame());
            if (this.walkingSound.isPlaying) this.walkingSound.stop();
        }

        if (!this.inRoom && this.boxContainsScreenPoint(this.roomTrigger, this.player.x, this.player.y + FOOT_OFFSET))
        {
            this.enterRoom();
        }
        else if (!this.inRoom && this.classEntry && !this.sectionLocked('trida') && this.boxContainsScreenPoint(this.classEntry, this.player.x, this.player.y + FOOT_OFFSET))
        {
            this.enterClass();
        }

        // The pen is entered with the "Vstoupit do ohrady" button, shown while the player touches the entry area.
        const penHit = this.inRoom || this.transitioning ? undefined
            : this.penEntries.find(box => this.boxContainsScreenPoint(box, this.player.x, this.player.y + FOOT_OFFSET));
        if (penHit) this.penDoor = penHit;
        const atPenEntry = !!penHit;
        if (atPenEntry !== this.atPenEntry)
        {
            this.atPenEntry = atPenEntry;
            EventBus.emit('pen-zone', atPenEntry);
        }
        // The maze works the same way: "Vstoupit do bludiště" while the player touches the entry area.
        const atMazeEntry = !this.inRoom && !this.transitioning && !!this.mazeEntry && !this.sectionLocked('labyrint')
            && this.boxContainsScreenPoint(this.mazeEntry, this.player.x, this.player.y + FOOT_OFFSET);
        if (atMazeEntry !== this.atMazeEntry)
        {
            this.atMazeEntry = atMazeEntry;
            EventBus.emit('maze-zone', atMazeEntry);
        }

        if (this.area)
        {
            const footY = this.player.y + FOOT_OFFSET * this.characterScaleMultiplier();
            const exits = this.area === 'pen' ? this.penExit : this.mazeExit;
            if (exits.some(zone => this.boxContainsScreenPoint(zone, this.player.x, footY)))
            {
                this.leaveRoom();
                return;
            }
        }

        const atTreeEntry = !this.inRoom && !this.transitioning && !!this.treeEntry
            && this.boxContainsScreenPoint(this.treeEntry, this.player.x, this.player.y + FOOT_OFFSET);
        if (atTreeEntry !== this.atTreeEntry)
        {
            this.atTreeEntry = atTreeEntry;
            EventBus.emit('tree-zone', atTreeEntry);
        }

        // "Konverzovat s mamkou Elišky": offered while the player stands in the tree_rozhovortrigger area.
        const atTreeTalk = this.inTree && this.mom.canStart && this.sectionPlayable('strom')
            && this.treeTalk.some(zone => this.boxContainsScreenPoint(zone, this.player.x, this.player.y + FOOT_OFFSET * TREE_CHARACTER_SCALE_MULTIPLIER));
        if (atTreeTalk !== this.atTreeTalk)
        {
            this.atTreeTalk = atTreeTalk;
            EventBus.emit('tree-talk-zone', atTreeTalk);
        }

        if (this.inTree)
        {
            // Whoever stands lower on the floor is drawn in front (cats and the mum are sorted the same way).
            this.player.setDepth((this.player.y + FOOT_OFFSET * TREE_CHARACTER_SCALE_MULTIPLIER) / 1000);
            const footY = this.player.y + FOOT_OFFSET * this.characterScaleMultiplier();
            if (this.treeExit.some(zone => this.boxContainsScreenPoint(zone, this.player.x, footY)))
            {
                this.leaveRoom();
                return;
            }
        }

        if (this.inClass)
        {
            const footY = this.player.y + FOOT_OFFSET * this.characterScaleMultiplier();
            // Whoever stands lower is drawn in front (Mikuláš is sorted the same way).
            this.player.setDepth(footY / 1000);
            if (this.classExit.some(zone => this.boxContainsScreenPoint(zone, this.player.x, footY)))
            {
                this.leaveRoom();
                return;
            }
        }

        if (this.inRoom && !this.inClass && !this.inTree && !this.area)
        {
            const atComputer = this.sectionPlayable('internet') && this.spaceEntres.some(zone => this.boxContainsScreenPoint(zone, this.player.x, this.player.y));
            if (atComputer !== this.atComputer)
            {
                this.atComputer = atComputer;
                EventBus.emit('computer-zone', atComputer);
            }
        }

        if (this.inRoom && !this.inClass && !this.inTree && !this.area && !this.inOnlineWorld)
        {
            const atBed = this.sectionPlayable('snap') && this.bedZones.some(zone => this.boxContainsScreenPoint(zone, this.player.x, this.player.y));
            if (atBed !== this.atBed)
            {
                this.atBed = atBed;
                this.emitBedZone(atBed);
            }
        }

        this.story.update(this.player.x, this.player.y);
        this.mazeStory.update(this.area === 'maze', this.area === 'maze' && this.sectionPlayable('labyrint') && this.boxContainsScreenPoint(this.mazeNewTarget ?? MAZE_BENCH, this.player.x, this.player.y + FOOT_OFFSET * this.characterScaleMultiplier()));
        this.hayStory.update(this.area === 'pen' && this.sectionPlayable('kralikarna'), this.player.x, this.player.y + FOOT_OFFSET * this.characterScaleMultiplier());
        this.cat.update();
    }
}
