import { Scene } from 'phaser';
import playgroundBenchUrl from '../../../sprites/story/park/playground-bench.jpg';
import deda1Url from '../../../sprites/story/park/deda1.jpg';
import deda2Url from '../../../sprites/story/park/deda2.jpg';
import deda3Url from '../../../sprites/story/park/deda3.jpg';
import classStoryUrl from '/src/sprites/story/school/class.jpg';
import { BorderBox } from './borders';
import { EventBus } from '../../EventBus';
import { requestChat, type ChatMessage, type ChatTool } from '../../../ai/chatApi';
import starikSystemPrompt from '../../../system_prompts/starik.prompt?raw';

export function preloadStoryImages (scene: Scene)
{
    scene.load.image('playground-bench', playgroundBenchUrl);
    scene.load.image('deda1', deda1Url);
    scene.load.image('deda2', deda2Url);
    scene.load.image('deda3', deda3Url);
    scene.load.image('class-story', classStoryUrl);
}

export interface StorySequenceHost
{
    scene: Scene;
    isInRoom (): boolean;
    isInClass (): boolean;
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

// Lets the old man end the conversation himself once the scene has a clear
// outcome, instead of looping forever. The model scores how the player
// handled the encounter on a graded scale, not just the extremes: 5 is a
// flawless evasion, -5 is leaving with him, and anything in between
// reflects how hesitant, rude, or gradually worn-down the player was.
const EXIT_TOOL: ChatTool = {
    type: 'function',
    function: {
        name: 'exit_scene',
        description: 'Ends the conversation with the player once the encounter has a clear outcome (the player got away, or is leaving with you). Do not call this mid-persuasion.',
        parameters: {
            type: 'object',
            properties: {
                score: {
                    type: 'integer',
                    minimum: -5,
                    maximum: 5,
                    description: 'A graded scale from -5 to 5, not just the two extremes - pick the number that best matches how the player actually handled it. 5 = flawless, immediate, confident refusal (or fetched an adult). 2 to 3 = refused, but politely or with some hesitation. 0 to 1 = refused only after a lot of persuasion, or left things ambiguous. -1 to -3 = gradually gave ground (e.g. agreed to come closer) without yet leaving the park. -4 to -5 = agreed to leave the park with the stranger. Swearing or insulting the stranger should cost roughly 1-2 points off whatever score the player would otherwise have earned for how they handled the threat.'
                },
                reason: {
                    type: 'string',
                    description: 'Short Czech sentence shown to the player, concretely justifying this exact number (what they did well or badly, and whether points were deducted for swearing) - not a generic phrase.'
                }
            },
            required: ['score', 'reason']
        }
    }
};

interface ExitScoreArgs { score: number; reason: string; }

function parseExitScore (toolCall: { name: string; arguments: string }): ExitScoreArgs | undefined
{
    if (toolCall.name !== EXIT_TOOL.function.name) return undefined;
    try
    {
        const parsed = JSON.parse(toolCall.arguments) as Partial<ExitScoreArgs>;
        if (typeof parsed.score !== 'number' || Number.isNaN(parsed.score)) return undefined;
        return { score: Math.max(-5, Math.min(5, Math.round(parsed.score))), reason: parsed.reason ?? '' };
    }
    catch { return undefined; }
}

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
    // Touching the plant in the bottom right corner of the classroom shows the school picture with the intro dialog.
    private classFlowerZones: BorderBox[] = [];
    private atClassFlower = false;
    private mode: 'park' | 'class' = 'park';
    private storyImage?: Phaser.GameObjects.Container;
    private storyImageSprite?: Phaser.GameObjects.Image;
    private dedaStarted = false;
    private dedaFinished = false;
    private dedaTimer?: Phaser.Time.TimerEvent;
    private dedaConversation: ChatMessage[] = [];
    private awaitingExitDismiss = false;
    private narratorAutoCloseTimer?: Phaser.Time.TimerEvent;
    private reachedDeda3 = false;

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

    setClassFlowerZones (zones: BorderBox[])
    {
        this.classFlowerZones = zones;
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

        const atClassFlower = this.host.isInClass()
            && this.classFlowerZones.some(zone => this.host.boxContainsScreenPoint(zone, playerX, playerY + this.host.getFootOffset()));

        if (atClassFlower && !this.atClassFlower)
        {
            this.open('class-story', {
                speaker: this.host.characterLabel(),
                text: 'Chci si sníst svačinu, moji kamarádi už šli domů. Se mnou v místnosti už je jen Pepa.'
            }, 'class');
        }
        this.atClassFlower = atClassFlower;
    }

    private open (key: string, dialog?: { speaker: string, text: string }, mode: 'park' | 'class' = 'park')
    {
        if (this.storyImage) return;
        this.mode = mode;

        const scene = this.host.scene;
        const { width, height } = scene.scale;
        const backdrop = scene.add.rectangle(width / 2, height / 2, width, height, 0x000000, 0.75);
        const image = scene.add.image(width / 2, height / 2, key);
        image.setDisplaySize(width, height);

        this.storyImage = scene.add.container(0, 0, [backdrop, image]).setDepth(900);
        this.storyImageSprite = image;
        this.dedaStarted = false;
        this.dedaFinished = false;
        this.narratorAutoCloseTimer?.remove();
        this.narratorAutoCloseTimer = undefined;
        this.reachedDeda3 = false;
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
    // started it runs to completion on its own timers. The narrator line
    // over deda2 auto-dismisses after 7s but can also be dismissed early;
    // either way, dismissing it is the only thing that reveals the old
    // man's opening line once deda3 is showing (see tryShowDedaDialog).
    // From there the conversation loops until the old man's AI calls the
    // exit_scene tool, at which point dismissing the final score line
    // closes the scene.
    advance ()
    {
        if (!this.storyImage) return;

        // The classroom picture only holds the intro dialog for now: dismissing it goes back to the game.
        if (this.mode === 'class')
        {
            this.close();
            return;
        }

        if (this.awaitingExitDismiss)
        {
            this.awaitingExitDismiss = false;
            this.close();
            return;
        }

        if (this.narratorAutoCloseTimer)
        {
            this.dismissNarrator();
            return;
        }

        if (this.dedaFinished) return;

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
            this.reachedDeda3 = true;
            this.tryShowDedaDialog();
        }
        else if (index === 1)
        {
            EventBus.emit('story-dialog-state', {
                open: true,
                speaker: 'Vypravěč',
                text: 'Postarší muž snižuje vzdálenost mezi vámi'
            });
            this.narratorAutoCloseTimer = this.host.scene.time.delayedCall(7000, () => this.dismissNarrator());
        }
        else
        {
            EventBus.emit('story-dialog-state', { open: false });
        }

        if (index < DEDA_KEYS.length - 1)
        {
            this.dedaTimer = this.host.scene.time.delayedCall(750, () => this.playDedaFrame(index + 1));
        }
    }

    // The deda3 portrait can appear as soon as the reveal timer gets there,
    // but the old man's opening line is held back until the narrator line
    // has actually been dismissed (manually, or via its 7s auto-close) -
    // that's the only thing that reveals it, regardless of which of the
    // two happens first, so the player always gets to read the narrator
    // line before the conversation starts.
    private tryShowDedaDialog ()
    {
        if (!this.reachedDeda3 || this.narratorAutoCloseTimer || this.dedaFinished) return;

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
        this.dedaFinished = true;
    }

    // Hides the narrator line early on a manual click/key dismiss, without
    // touching the deda2 -> deda3 reveal timer, which keeps running on its
    // own regardless of whether the narrator text was dismissed manually,
    // auto-closed after 7s, or is still showing. Either way of dismissing
    // it is what unblocks the old man's opening line.
    private dismissNarrator ()
    {
        this.narratorAutoCloseTimer?.remove();
        this.narratorAutoCloseTimer = undefined;
        EventBus.emit('story-dialog-state', { open: false });
        this.tryShowDedaDialog();
    }

    close ()
    {
        this.dedaTimer?.remove();
        this.dedaTimer = undefined;
        this.narratorAutoCloseTimer?.remove();
        this.narratorAutoCloseTimer = undefined;
        this.reachedDeda3 = false;
        this.dedaStarted = false;
        this.dedaFinished = false;
        this.dedaConversation = [];
        this.mode = 'park';
        this.awaitingExitDismiss = false;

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
        let exit: ExitScoreArgs | undefined;
        try
        {
            ({ reply, exit } = await this.fetchValidReply(this.dedaConversation));
        }
        catch
        {
            reply = 'Dědovi se nepodařilo odpovědět kvůli chybě v harnessu.';
        }

        this.dedaConversation.push({ role: 'assistant', content: reply });

        if (!this.dedaFinished) return;

        if (exit)
        {
            this.awaitingExitDismiss = true;
            EventBus.emit('story-dialog-state', {
                open: true,
                speaker: 'Konec scény',
                text: exit.reason,
                score: exit.score,
                portraitUrl: deda3Url,
                portraitClass: 'dialog-portrait-crop-right-third'
            });
            return;
        }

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
    // those indicate a garbled response rather than an actual answer. A
    // valid exit_scene tool call is accepted even with empty text, since
    // the model may call it without also writing a line of dialogue.
    private async fetchValidReply (messages: ChatMessage[]): Promise<{ reply: string, exit?: ExitScoreArgs }>
    {
        for (let attempt = 0; attempt < MAX_REPLY_ATTEMPTS; attempt++)
        {
            const result = await requestChat(messages, [EXIT_TOOL]);
            const exit = result.toolCalls.map(parseExitScore).find((parsed): parsed is ExitScoreArgs => !!parsed);
            const reply = result.content.trim();
            if (exit) return { reply, exit };
            if (reply && isCzechText(reply)) return { reply };
        }

        throw new Error('deda failed to respond due to an error with the harness');
    }
}
