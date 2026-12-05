import { Scene } from 'phaser';
import { BorderBox } from './borders';
import { CHARACTER_ORDER, CONTENT_HEIGHT, type Character } from './characterSheets';

export interface NpcHost
{
    scene: Scene;
    playerCharacter: Character;
    // Where the NPCs may pause (npc_street.txt), in image coordinates.
    stopAreas: BorderBox[];
    // The only region the NPCs may walk in (cesta_pro_noc.txt), in image coordinates.
    pathAreas: BorderBox[];
    targetHeight: number;
    footOffset: number;
    canStandAt (x: number, y: number): boolean;
    toScreenCoords (x: number, y: number): { x: number; y: number };
    getPlayer (): Phaser.GameObjects.Sprite;
}

const MIN_NPCS = 1;
const MAX_NPCS = 3;
const NPC_SPEED = 70;
const GIVE_UP_MS = 20000;   // not at the destination area after this long -> head for a different area
const STOP_MS: [number, number] = [8000, 15000];
const ARRIVE_DISTANCE = 6;
const CELL = 6;   // A* grid cell size in pixels (paths can be thin, so keep it small)

// Alzak NPCs play their jingles from their own position. Each dies off sharply with distance, so
// it's inaudible once the player is more than two character-heights away. alza2 plays first, at
// full volume; alza plays second, capped at half.
const ALZA_SOUND_ENABLED = false;
const ALZA_RANGE_HEIGHTS = 2;
const ALZA_FALLOFF_POWER = 4;
// [alza2, alza] peak volumes, matching the sounds/play order below.
const ALZA_PEAK_VOLUMES: [number, number] = [1, 0.5];
// They alternate between the two jingles, with this much silence between each.
const ALZA_SILENCE_MS = 4000;

type Facing = 'down' | 'up' | 'left';

type Point = { x: number; y: number };

interface Npc
{
    path: Point[];
    sprite: Phaser.GameObjects.Sprite;
    character: Character;
    facing: Facing;
    target: Point | null;
    waitMs: number;
    travelMs: number;
    // Index in stopAreas of the area the NPC last rested in / is heading to (so the next one is a different one).
    area: number;
    // Only set on 'alzak' NPCs - [alza2, alza], alternated with ALZA_SILENCE_MS of silence between them.
    alzaSounds?: [Phaser.Sound.WebAudioSound, Phaser.Sound.WebAudioSound];
    alzaCycleTimer?: Phaser.Time.TimerEvent;
    alzaIndex: 0 | 1;
    // Whether the alza loop is currently meant to be running (guards setActive, called every
    // frame, from restarting it mid-cycle during the silent gap when neither sound isPlaying).
    alzaRunning: boolean;
}

const rand = (min: number, max: number) => min + Math.random() * (max - min);

// 1-3 random NPC characters (never the one the player picked) wander the street and now and then
// pause in one of the npc_street areas. Alzak is always one of them (unless the player picked him).
// They only exist on the main map (outside the house / classroom).
export class NpcManager
{
    private npcs: Npc[] = [];
    private cols = 0;
    private rows = 0;
    private walk = new Uint8Array(0);

    constructor (private host: NpcHost) {}

    create ()
    {
        this.buildGrid();
        // Alzak always wanders the map (unless the player picked him, in which case a second
        // copy would just be a clone of the player - so he follows the normal random pick then).
        const playerIsAlzak = this.host.playerCharacter === 'alzak';
        const pool = CHARACTER_ORDER.filter(c => c !== this.host.playerCharacter && c !== 'alzak');
        const available = pool.length + (playerIsAlzak ? 0 : 1);
        const count = Math.min(available, MIN_NPCS + Math.floor(Math.random() * (MAX_NPCS - MIN_NPCS + 1)));
        const characters: Character[] = playerIsAlzak ? [] : ['alzak'];
        while (characters.length < count) characters.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);

        for (const character of characters)
        {
            const sprite = this.host.scene.add.sprite(0, 0, character, 0);
            sprite.setScale(this.host.targetHeight / CONTENT_HEIGHT[character]);
            const npc: Npc = { path: [], sprite, character, facing: 'down', target: null, waitMs: 0, travelMs: 0, area: -1, alzaIndex: 0, alzaRunning: false };
            if (character === 'alzak' && ALZA_SOUND_ENABLED)
            {
                const sounds: [Phaser.Sound.WebAudioSound, Phaser.Sound.WebAudioSound] = [
                    this.host.scene.sound.add('alza2-sfx', { volume: 0 }) as Phaser.Sound.WebAudioSound,
                    this.host.scene.sound.add('alza-sfx', { volume: 0 }) as Phaser.Sound.WebAudioSound
                ];
                npc.alzaSounds = sounds;
                // A single persistent listener per sound (not re-added each cycle), so repeated
                // start/stop never stacks duplicate callbacks.
                const onComplete = () => this.onAlzaComplete(npc);
                sounds[0].on('complete', onComplete);
                sounds[1].on('complete', onComplete);
                this.startAlzaCycle(npc);
            }
            this.placeRandomly(npc);
            this.npcs.push(npc);
        }
    }

    // Starts (or resumes) the alza2 -> silence -> alza -> silence -> ... loop from npc.alzaIndex.
    // No-op if already running, so callers don't need to worry about double-starting it.
    private startAlzaCycle (npc: Npc)
    {
        if (npc.alzaRunning) return;
        npc.alzaRunning = true;
        npc.alzaSounds![npc.alzaIndex].play();
    }

    // Fires when either jingle finishes playing out on its own (never from a manual .stop()).
    private onAlzaComplete (npc: Npc)
    {
        if (!npc.alzaRunning) return;
        npc.alzaCycleTimer = this.host.scene.time.delayedCall(ALZA_SILENCE_MS, () => {
            if (!npc.alzaRunning) return;
            npc.alzaIndex = npc.alzaIndex === 0 ? 1 : 0;
            npc.alzaSounds![npc.alzaIndex].play();
        });
    }

    private stopAlzaCycle (npc: Npc)
    {
        npc.alzaRunning = false;
        npc.alzaCycleTimer?.remove();
        npc.alzaCycleTimer = undefined;
        npc.alzaSounds!.forEach(s => s.stop());
    }

    setActive (active: boolean)
    {
        for (const npc of this.npcs)
        {
            npc.sprite.setVisible(active);
            if (!active) npc.sprite.anims.stop();
            if (npc.alzaSounds)
            {
                if (active) this.startAlzaCycle(npc);
                else this.stopAlzaCycle(npc);
            }
        }
    }

    update (deltaMs: number)
    {
        const player = this.host.getPlayer();
        for (const npc of this.npcs)
        {
            this.step(npc, deltaMs);
            // Whoever is lower on the screen is in front.
            npc.sprite.setDepth(npc.sprite.y < player.y ? -1 : 1);
            if (npc.alzaSounds) this.updateAlzaVolume(npc, player);
        }
    }

    private updateAlzaVolume (npc: Npc, player: Phaser.GameObjects.Sprite)
    {
        const distance = Math.hypot(npc.sprite.x - player.x, npc.sprite.y - player.y);
        const range = this.host.targetHeight * ALZA_RANGE_HEIGHTS;
        const t = Math.min(1, Math.max(0, 1 - distance / range));
        const falloff = Math.pow(t, ALZA_FALLOFF_POWER);
        npc.alzaSounds!.forEach((s, i) => s.setVolume(ALZA_PEAK_VOLUMES[i] * falloff));
    }

    private placeRandomly (npc: Npc)
    {
        const point = this.randomWalkablePoint();
        if (point) npc.sprite.setPosition(point.x, point.y);
    }

    // A random spot on the path: pick a path box (bigger boxes more likely), then a point inside it.
    private randomWalkablePoint (): { x: number; y: number } | null
    {
        const areas = this.host.pathAreas;
        const total = areas.reduce((sum, a) => sum + a.width * a.height, 0);
        if (total <= 0) return null;
        for (let i = 0; i < 60; i++)
        {
            let pick = Math.random() * total;
            const area = areas.find(a => (pick -= a.width * a.height) <= 0) ?? areas[0];
            const feet = this.host.toScreenCoords(area.x + Math.random() * area.width, area.y + Math.random() * area.height);
            const point = { x: feet.x, y: feet.y - this.host.footOffset };
            if (this.host.canStandAt(point.x, point.y)) return point;
        }
        return null;
    }

    // A spot inside a random npc_street area other than `exclude` (when there is more than one).
    private randomStopPoint (exclude: number): { point: Point; area: number } | null
    {
        const areas = this.host.stopAreas;
        if (areas.length === 0) return null;
        for (let i = 0; i < 30; i++)
        {
            let index = Math.floor(Math.random() * areas.length);
            if (areas.length > 1 && index === exclude) index = (index + 1) % areas.length;
            const area = areas[index];
            const feet = this.host.toScreenCoords(area.x + rand(0.25, 0.75) * area.width, area.y + rand(0.25, 0.75) * area.height);
            const point = { x: feet.x, y: feet.y - this.host.footOffset };
            if (this.host.canStandAt(point.x, point.y)) return { point, area: index };
        }
        return null;
    }

    // Picks the next npc_street area and plans an A* route to it. The NPC only ever stops in these areas.
    private pickTarget (npc: Npc)
    {
        npc.target = null;
        npc.path = [];
        npc.travelMs = 0;

        let exclude = npc.area;
        for (let i = 0; i < 6; i++)
        {
            const stop = this.randomStopPoint(exclude);
            if (!stop) break;
            const path = this.findPath({ x: npc.sprite.x, y: npc.sprite.y }, stop.point);
            if (path)
            {
                npc.target = stop.point;
                npc.path = path;
                npc.area = stop.area;
                return;
            }
            exclude = stop.area;   // unreachable from here: try another one
        }
    }

    // ---- A* over a grid of walkable cells (built once; the main map never changes) ----

    private buildGrid ()
    {
        const { width, height } = this.host.scene.scale;
        this.cols = Math.ceil(width / CELL);
        this.rows = Math.ceil(height / CELL);
        this.walk = new Uint8Array(this.cols * this.rows);
        for (let r = 0; r < this.rows; r++)
        {
            for (let c = 0; c < this.cols; c++)
            {
                this.walk[r * this.cols + c] = this.host.canStandAt((c + 0.5) * CELL, (r + 0.5) * CELL) ? 1 : 0;
            }
        }
    }

    private cellOf (p: Point)
    {
        const c = Math.min(this.cols - 1, Math.max(0, Math.floor(p.x / CELL)));
        const r = Math.min(this.rows - 1, Math.max(0, Math.floor(p.y / CELL)));
        return r * this.cols + c;
    }

    private nearestWalkableCell (p: Point): number
    {
        const start = this.cellOf(p);
        if (this.walk[start]) return start;
        const c0 = start % this.cols;
        const r0 = Math.floor(start / this.cols);
        for (let radius = 1; radius <= 12; radius++)
        {
            for (let dr = -radius; dr <= radius; dr++)
            {
                for (let dc = -radius; dc <= radius; dc++)
                {
                    if (Math.max(Math.abs(dr), Math.abs(dc)) !== radius) continue;
                    const c = c0 + dc, r = r0 + dr;
                    if (c < 0 || r < 0 || c >= this.cols || r >= this.rows) continue;
                    if (this.walk[r * this.cols + c]) return r * this.cols + c;
                }
            }
        }
        return -1;
    }

    private lineClear (a: Point, b: Point)
    {
        const steps = Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / (CELL / 2));
        for (let i = 1; i < steps; i++)
        {
            const t = i / steps;
            if (!this.host.canStandAt(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t)) return false;
        }
        return true;
    }

    private findPath (from: Point, to: Point): Point[] | null
    {
        const start = this.nearestWalkableCell(from);
        const goal = this.nearestWalkableCell(to);
        if (start < 0 || goal < 0) return null;

        const { cols, rows, walk } = this;
        const size = cols * rows;
        const g = new Float32Array(size).fill(Infinity);
        const parent = new Int32Array(size).fill(-1);
        const closed = new Uint8Array(size);
        const gc = goal % cols, gr = Math.floor(goal / cols);
        const h = (i: number) =>
        {
            const dx = Math.abs((i % cols) - gc), dy = Math.abs(Math.floor(i / cols) - gr);
            return Math.max(dx, dy) + (Math.SQRT2 - 1) * Math.min(dx, dy);
        };

        // Binary min-heap of [f, cell].
        const heap: [number, number][] = [];
        const push = (item: [number, number]) =>
        {
            heap.push(item);
            let i = heap.length - 1;
            while (i > 0)
            {
                const up = (i - 1) >> 1;
                if (heap[up][0] <= heap[i][0]) break;
                [heap[up], heap[i]] = [heap[i], heap[up]];
                i = up;
            }
        };
        const pop = () =>
        {
            const top = heap[0];
            const last = heap.pop()!;
            if (heap.length > 0)
            {
                heap[0] = last;
                let i = 0;
                for (;;)
                {
                    const l = 2 * i + 1, r = l + 1;
                    let m = i;
                    if (l < heap.length && heap[l][0] < heap[m][0]) m = l;
                    if (r < heap.length && heap[r][0] < heap[m][0]) m = r;
                    if (m === i) break;
                    [heap[m], heap[i]] = [heap[i], heap[m]];
                    i = m;
                }
            }
            return top;
        };

        g[start] = 0;
        push([h(start), start]);
        let found = false;
        while (heap.length > 0)
        {
            const cur = pop()[1];
            if (closed[cur]) continue;
            closed[cur] = 1;
            if (cur === goal) { found = true; break; }
            const c = cur % cols, r = Math.floor(cur / cols);
            for (let dr = -1; dr <= 1; dr++)
            {
                for (let dc = -1; dc <= 1; dc++)
                {
                    if (dr === 0 && dc === 0) continue;
                    const nc = c + dc, nr = r + dr;
                    if (nc < 0 || nr < 0 || nc >= cols || nr >= rows) continue;
                    const next = nr * cols + nc;
                    if (!walk[next] || closed[next]) continue;
                    // No cutting corners diagonally.
                    if (dr !== 0 && dc !== 0 && (!walk[r * cols + nc] || !walk[nr * cols + c])) continue;
                    const cost = g[cur] + (dr !== 0 && dc !== 0 ? Math.SQRT2 : 1);
                    if (cost < g[next])
                    {
                        g[next] = cost;
                        parent[next] = cur;
                        push([cost + h(next), next]);
                    }
                }
            }
        }
        if (!found) return null;

        const cells: Point[] = [];
        for (let i = goal; i !== -1; i = parent[i])
        {
            cells.push({ x: ((i % cols) + 0.5) * CELL, y: (Math.floor(i / cols) + 0.5) * CELL });
        }
        cells.reverse();
        cells[0] = from;
        cells[cells.length - 1] = to;

        // String pulling: drop waypoints whenever there is a clear straight line past them.
        const route: Point[] = [];
        let i = 0;
        while (i < cells.length - 1)
        {
            let j = cells.length - 1;
            while (j > i + 1 && !this.lineClear(cells[i], cells[j])) j--;
            route.push(cells[j]);
            i = j;
        }
        return route;
    }

    private idle (npc: Npc)
    {
        npc.sprite.anims.stop();
        npc.sprite.setTexture(npc.character, npc.facing === 'down' ? 0 : npc.facing === 'up' ? 4 : 8);
    }

    private step (npc: Npc, deltaMs: number)
    {
        if (npc.waitMs > 0)
        {
            npc.waitMs -= deltaMs;
            this.idle(npc);
            return;
        }

        if (!npc.target) this.pickTarget(npc);
        if (!npc.target || npc.path.length === 0)
        {
            npc.target = null;
            npc.waitMs = 500;
            return;
        }

        const sprite = npc.sprite;
        const waypoint = npc.path[0];
        const dxTotal = waypoint.x - sprite.x;
        const dyTotal = waypoint.y - sprite.y;
        const distance = Math.hypot(dxTotal, dyTotal);

        if (distance <= ARRIVE_DISTANCE)
        {
            npc.path.shift();
            if (npc.path.length === 0)
            {
                // Arrived: rest a while, then wander on.
                npc.target = null;
                npc.waitMs = rand(...STOP_MS);
            }
            return;
        }

        const stepLength = Math.min(NPC_SPEED * deltaMs / 1000, distance);
        const dx = dxTotal / distance * stepLength;
        const dy = dyTotal / distance * stepLength;
        let moved = false;

        if (this.host.canStandAt(sprite.x + dx, sprite.y)) { sprite.x += dx; moved = true; }
        if (this.host.canStandAt(sprite.x, sprite.y + dy)) { sprite.y += dy; moved = true; }

        if (moved)
        {
            if (Math.abs(dxTotal) > Math.abs(dyTotal))
            {
                npc.facing = 'left';
                sprite.setFlipX(dx < 0);
            }
            else
            {
                npc.facing = dy < 0 ? 'up' : 'down';
                sprite.setFlipX(false);
            }
            sprite.play(`${npc.character}-walk-${npc.facing}`, true);
        }
        else
        {
            this.idle(npc);
        }

        // Not there after 20 s: give up on this area and head for another one.
        npc.travelMs += deltaMs;
        if (npc.travelMs >= GIVE_UP_MS) this.pickTarget(npc);
    }
}
