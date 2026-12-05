import { isTaskDone, miniDone } from '../progressBridge';

// Scene names used by the section pop-ups.
export type SceneKey = 'main' | 'room' | 'class' | 'tree' | 'pen' | 'maze' | 'online';

const snapDone = () => isTaskDone('snap-eliska') && isTaskDone('snap-marek');
const internetDone = () => isTaskDone('ig-eliska') && isTaskDone('ig-soutez') && isTaskDone('ig-marek');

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
