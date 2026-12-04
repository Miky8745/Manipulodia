import { Scene } from 'phaser';
import playgroundBenchUrl from '../../../sprites/story/park/playground-bench.jpg';
import deda1Url from '../../../sprites/story/park/deda1.jpg';
import deda2Url from '../../../sprites/story/park/deda2.jpg';
import deda3Url from '../../../sprites/story/park/deda3.jpg';
import { BorderBox } from './borders';
import { EventBus } from '../../EventBus';
import starikSystemPrompt from '../../../system_prompts/starik.prompt?raw';

interface ChatMessage
{
    role: 'system' | 'user' | 'assistant';
    content: string;
}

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

// Czech letters/diacritics, basic Latin, digits, whitespace and common
// punctuation. Anything outside this set (CJK characters, stray Polish
// letters like "ż", etc.) means the model garbled the reply and it must
// be discarded and re-requested rather than shown to the player.
const ALLOWED_REPLY_CHARS = /^[\sA-Za-zÁáČčĎďÉéĚěÍíŇňÓóŘřŠšŤťÚúŮůÝýŽž0-9.,!?;:'"„“”’‘()\-–—…%/]*$/;
const MAX_REPLY_ATTEMPTS = 10;

function isCzechText (text: string): boolean
{
    return ALLOWED_REPLY_CHARS.test(text);
}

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
    private dedaConversation: ChatMessage[] = [];
    private awaitingNarratorDismiss = false;

    constructor (private host: StorySequenceHost)
    {
        EventBus.on('story-dialog-answer', (text: string) => this.onAnswer(text));
    }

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
                text: 'Sedím na lavičce v parku a čekám na kamaráda.'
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
        this.awaitingNarratorDismiss = false;
        backdrop.setInteractive();
        backdrop.on('pointerdown', () => this.advance());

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
    // started it runs to completion on its own timers, except for the
    // narrator line, which waits for the player to dismiss it — so an
    // eager click can't skip past deda3. Once the reveal reaches deda3
    // the player is talking to the old man and the conversation loops
    // indefinitely — there is currently no way to close it from here;
    // that will come from an AI tool call later.
    advance ()
    {
        if (!this.storyImage) return;

        if (this.dedaFinished) return;

        if (this.awaitingNarratorDismiss)
        {
            this.awaitingNarratorDismiss = false;
            this.playDedaFrame(2);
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

        if (index === DEDA_KEYS.length - 1)
        {
            const openingLine = 'Ahoj, neviděl jsi mého psa? Pomůžeš mi ho najít?';
            this.dedaConversation = [
                { role: 'system', content: starikSystemPrompt.trim() },
                { role: 'assistant', content: openingLine }
            ];
            EventBus.emit('story-dialog-state', {
                open: true,
                speaker: 'Stařík',
                text: openingLine,
                portraitUrl: deda3Url,
                portraitClass: 'dialog-portrait-crop-right-third',
                askOpenAnswer: true
            });
        }
        else if (index === 1)
        {
            EventBus.emit('story-dialog-state', {
                open: true,
                speaker: 'Vypravěč',
                text: 'Postarší muž snižuje vzdálenost mezi vámi a ním'
            });
            this.awaitingNarratorDismiss = true;
            return;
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
        this.dedaConversation = [];
        this.awaitingNarratorDismiss = false;

        if (!this.storyImage) return;

        this.storyImage.destroy();
        this.storyImage = undefined;
        this.storyImageSprite = undefined;
        EventBus.emit('story-dialog-state', { open: false });
    }

    // Fired when the player submits an answer to the old man. The player's
    // own line is shown immediately while the AI reply streams in behind it,
    // then the reply replaces it and the conversation continues.
    private async onAnswer (text: string)
    {
        if (!this.dedaFinished) return;

        EventBus.emit('story-dialog-state', {
            open: true,
            speaker: this.host.characterLabel(),
            text,
            character: this.host.characterId(),
            askOpenAnswer: true,
            busy: true
        });

        this.dedaConversation.push({ role: 'user', content: text });

        let reply: string;
        try
        {
            reply = await this.fetchValidReply(this.dedaConversation);
        }
        catch
        {
            reply = 'Dědovi se nepodařilo odpovědět kvůli chybě v harnessu.';
        }

        this.dedaConversation.push({ role: 'assistant', content: reply });

        if (!this.dedaFinished) return;

        EventBus.emit('story-dialog-state', {
            open: true,
            speaker: 'Stařík',
            text: reply,
            portraitUrl: deda3Url,
            portraitClass: 'dialog-portrait-crop-right-third',
            askOpenAnswer: true
        });
    }

    // Retries the request when the model's reply contains non-Czech
    // characters (e.g. Chinese glyphs or stray accents like "ż"), since
    // those indicate a garbled response rather than an actual answer.
    private async fetchValidReply (messages: ChatMessage[]): Promise<string>
    {
        for (let attempt = 0; attempt < MAX_REPLY_ATTEMPTS; attempt++)
        {
            const reply = await this.fetchReply(messages);
            if (isCzechText(reply)) return reply;
        }

        throw new Error('deda failed to respond due to an error with the harness');
    }

    private async fetchReply (messages: ChatMessage[]): Promise<string>
    {
        const response = await fetch('/api/chat', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ messages })
        });

        if (!response.ok || !response.body)
        {
            throw new Error(`Request failed with ${response.status}`);
        }

        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';
        let content = '';

        while (true)
        {
            const { done, value } = await reader.read();
            if (done) break;

            buffer += decoder.decode(value, { stream: true });
            const lines = buffer.split('\n');
            buffer = lines.pop() ?? '';

            for (const line of lines)
            {
                const trimmed = line.trim();
                if (!trimmed.startsWith('data:')) continue;

                const payload = trimmed.slice(5).trim();
                if (payload === '[DONE]') continue;

                try
                {
                    const parsed = JSON.parse(payload);
                    const delta = parsed?.choices?.[0]?.delta?.content ?? '';
                    if (delta) content += delta;
                }
                catch { /* ignore malformed SSE chunk */ }
            }
        }

        return content.trim() || '...';
    }
}
