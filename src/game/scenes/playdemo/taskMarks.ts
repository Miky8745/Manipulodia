import { Scene } from 'phaser';
import { isTaskDone, miniDone } from '../progressBridge';

// Levitating red "!" at the entrance of every mini-game / scene with a task. It disappears once the task is done.
export type SceneKey = 'main' | 'room' | 'class' | 'tree' | 'pen' | 'maze' | 'online';

interface Mark
{
    scene: SceneKey;
    // position in pixels of that scene's picture (the spot the "!" floats above)
    x: number;
    y: number;
    done: () => boolean;
}

const snapDone = () => isTaskDone('snap-eliska') && isTaskDone('snap-marek');
const internetDone = () => isTaskDone('ig-eliska') && isTaskDone('ig-soutez') && isTaskDone('ig-marek');

const MARKS: Mark[] = [
    { scene: 'main', x: 376, y: 300, done: () => isTaskDone('trida') },     // the school (two older boys)
    { scene: 'main', x: 1347, y: 212, done: () => isTaskDone('park') },      // the bench by the ramps (stranger in the park)
    { scene: 'main', x: 254, y: 994, done: snapDone },                      // the house (Snapchat contacts)
    { scene: 'main', x: 1217, y: 612, done: () => miniDone('mamka') },      // the tree house (Eliška's mum)
    { scene: 'main', x: 612, y: 896, done: () => miniDone('babka') },       // the rabbit hutch (old woman), lower entrance
    { scene: 'main', x: 621, y: 668, done: () => miniDone('babka') },       // ... and the upper entrance
    { scene: 'room', x: 450, y: 918, done: snapDone },
    { scene: 'room', x: 610, y: 262, done: internetDone },                   // the computer (internet)
    { scene: 'online', x: 632, y: 186, done: internetDone },                 // the Instagram tile in the internet                      // by the bed in the house
    { scene: 'class', x: 1495, y: 1102, done: () => isTaskDone('trida') },  // the lunch box in the classroom
    { scene: 'tree', x: 428, y: 408, done: () => miniDone('mamka') },       // the mum
    { scene: 'maze', x: 1442, y: 48, done: () => miniDone('lavicka') },      // the bench in the maze
    { scene: 'pen', x: 1350, y: 334, done: () => miniDone('babka') }        // the hay
];

export class TaskMarks
{
    private items: { mark: Mark; box: Phaser.GameObjects.Container; hidden: boolean; removed: boolean }[] = [];
    private lastCheck = 0;

    constructor (private scene: Scene, private toScreen: (x: number, y: number) => { x: number; y: number }) {}

    create ()
    {
        for (const mark of MARKS)
        {
            const label = this.scene.add.text(0, 0, '!', {
                fontFamily: '"Arial Black", Impact, sans-serif',
                fontSize: '18px',
                fontStyle: 'bold',
                color: '#e11d1d',
                stroke: '#ffffff',
                strokeThickness: 4
            }).setOrigin(0.5, 0.82);
            const box = this.scene.add.container(0, 0, [label]).setDepth(500).setVisible(false);
            // Levitating: slow float up and down, with a small pulse.
            this.scene.tweens.add({ targets: label, y: -4, duration: 650, yoyo: true, repeat: -1, ease: 'Sine.easeInOut', delay: Math.random() * 400 });
            this.scene.tweens.add({ targets: label, scale: 1.1, duration: 650, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
            this.items.push({ mark, box, hidden: false, removed: false });
        }
    }

    // Called every frame: positions follow the current picture, task state is re-read twice a second.
    // While a task dialog is open (busy) the marks are hidden; once a task is solved its mark is deleted for good.
    update (current: SceneKey, now: number, busy = false)
    {
        if (now - this.lastCheck > 500)
        {
            this.lastCheck = now;
            for (const it of this.items) it.hidden = it.mark.done();
        }
        for (const it of this.items)
        {
            if (it.hidden && !it.removed)
            {
                it.removed = true;
                this.scene.tweens.killTweensOf(it.box.list);
                it.box.destroy();
            }
        }
        for (const it of this.items)
        {
            if (it.removed) continue;
            const show = it.mark.scene === current && !it.hidden && !busy;
            it.box.setVisible(show);
            if (show)
            {
                const p = this.toScreen(it.mark.x, it.mark.y);
                it.box.setPosition(p.x, p.y);
            }
        }
    }
}

// ---- Sections: a 3 s pop-up names the section when the player steps into it; when it is finished a "Sekce dokončena"
// pop-up appears and the player is sent back out of the picture. ----
interface Section
{
    id: string;
    title: string;
    scene: SceneKey;
    done: () => boolean;
}

const SECTIONS: Section[] = [
    { id: 'trida', title: 'Dva starší kluci ve třídě', scene: 'class', done: () => isTaskDone('trida') },
    { id: 'park', title: 'Cizí muž v parku', scene: 'main', done: () => isTaskDone('park') },
    { id: 'snap', title: 'Snapchat: noví kontakti', scene: 'room', done: snapDone },
    { id: 'internet', title: 'Internet: tři kontakty na Instagramu', scene: 'online', done: internetDone },
    { id: 'mamka', title: 'Maminka v domečku na stromě', scene: 'tree', done: () => miniDone('mamka') },
    { id: 'babka', title: 'Babička v králíkárně', scene: 'pen', done: () => miniDone('babka') }
];

const ANNOUNCED_KEY = 'manipulodia-sekce-v1';
const announced = (): Record<string, boolean> => { try { return JSON.parse(localStorage.getItem(ANNOUNCED_KEY) ?? '{}'); } catch { return {}; } };
const markAnnounced = (id: string) => { try { const a = announced(); a[id] = true; localStorage.setItem(ANNOUNCED_KEY, JSON.stringify(a)); } catch { /* storage blocked */ } };

export const SECTION_NOTICE_EVENT = 'section-notice';
export interface SectionNoticeData { kind: 'start' | 'done'; title: string }

export class SectionFlow
{
    private prev: SceneKey | null = null;
    private atPark = false;
    // sections whose task was already solved when the player stepped in: they are not announced again
    private entryDone = new Set<string>();

    constructor (private emit: (data: SectionNoticeData) => void) {}

    private enter (section: Section, first: boolean)
    {
        if (section.done())
        {
            // Coming back from the Snapchat page straight into the house: that finish still has to be announced.
            if (!(first && (section.id === 'snap' || section.id === 'internet') && !announced()[section.id])) this.entryDone.add(section.id);
            return;
        }
        this.entryDone.delete(section.id);
        this.emit({ kind: 'start', title: section.title });
    }

    // Returns the scene to leave when the section the player is in has just been finished (and no dialog is open any more).
    update (current: SceneKey, busy: boolean, atParkZone: boolean): boolean
    {
        const first = this.prev === null;
        if (current !== this.prev)
        {
            const section = SECTIONS.find(s => s.scene === current && s.scene !== 'main');
            if (section) this.enter(section, first);
            this.prev = current;
        }

        const park = SECTIONS.find(s => s.id === 'park')!;
        if (current === 'main' && atParkZone && !this.atPark && !park.done()) this.emit({ kind: 'start', title: park.title });
        this.atPark = atParkZone;

        if (busy) return false;
        for (const s of SECTIONS)
        {
            if (s.scene !== current || !s.done() || this.entryDone.has(s.id) || announced()[s.id]) continue;
            markAnnounced(s.id);
            this.emit({ kind: 'done', title: s.title });
            return current !== 'main';
        }
        return false;
    }
}
