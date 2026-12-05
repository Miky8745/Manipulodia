import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { EventBus } from './game/EventBus';
import StartPlayGame from './game/playMain';
import { LeaveRoomButton } from './LeaveRoomButton';
import { ComputerButton } from './ComputerButton';
import { BedButton } from './BedButton';
import { OnlineWorldButton } from './OnlineWorldButton';
import { StoryDialogBox } from './StoryDialogBox';
import { PetCatButton } from './PetCatButton';
import { NotificationBar } from './notify/NotificationBar';
import { useIncomingMessages } from './notify/useIncomingMessages';
import { TouchControls } from './TouchControls';
import { FullscreenButton } from './FullscreenButton';
import { useStageFit } from './useStageFit';
import { playerCharacter } from './apps/player';
import { currentNick, resetGameState } from './session';
import { withBase } from './basePath';

const STAGE_WIDTH = 1024;
const STAGE_HEIGHT = 768;

function PlayPage()
{
    useStageFit(STAGE_WIDTH, STAGE_HEIGHT);
    const game = useRef<Phaser.Game | null>(null);
    // New accounts write on their own while the player walks around; a pop-up opens the app.
    // Messages only arrive while the avatar is inside the internet environment.
    const [online, setOnline] = useState(false);
    useEffect(() => {
        EventBus.on('online-world-state', setOnline);
        return () => { EventBus.off('online-world-state', setOnline); };
    }, []);
    useIncomingMessages(playerCharacter().gender, undefined, online);

    useLayoutEffect(() => {
        if (game.current === null)
        {
            game.current = StartPlayGame('game-container');
        }

        return () => {
            game.current?.destroy(true);
            game.current = null;
        };
    }, []);

    // Enter presses the button currently on screen. The contextual ones (computer, cat) go before the permanent "leave" ones;
    // a notice at the top owns Enter while it is shown, and the story dialog has its own Enter.
    useEffect(() => {
        const onHudEnter = () => {
            if (document.querySelector('.notice, .story-dialog-box')) return;
            const button = ['.computer-button', '.bed-button', '.cat-button', '.online-world-leave-button', '.leave-room-button']
                .map(selector => document.querySelector<HTMLButtonElement>(selector))
                .find(el => el !== null && !el.disabled);
            button?.click();
        };
        EventBus.on('hud-enter', onHudEnter);
        return () => { EventBus.off('hud-enter', onHudEnter); };
    }, []);

    // Fullscreen needs a user gesture, so request it lazily on the first
    // touch rather than on mount. Phones only, since the rotate-to-fill
    // trick above only pays off once the browser chrome is also out of
    // the way; desktops/tablets with a mouse are unaffected.
    useEffect(() => {
        if (!window.matchMedia('(pointer: coarse)').matches) return;

        const requestFullscreen = () => {
            window.removeEventListener('pointerdown', requestFullscreen);
            if (document.fullscreenElement || !document.documentElement.requestFullscreen) return;
            document.documentElement.requestFullscreen().catch(() => {});
        };

        window.addEventListener('pointerdown', requestFullscreen, { once: true });
        return () => window.removeEventListener('pointerdown', requestFullscreen);
    }, []);

    // R: restart /play from scratch, keeping the nickname and the chosen character.
    useEffect(() => {
        const onKeyDown = (event: KeyboardEvent) => {
            if (event.key.toLowerCase() !== 'r' || event.repeat || event.ctrlKey || event.metaKey || event.altKey) return;
            const target = event.target as HTMLElement | null;
            if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)) return;

            const params = new URLSearchParams({ postava: playerCharacter().id });
            const prezdivka = currentNick();
            if (prezdivka) params.set('prezdivka', prezdivka);
            resetGameState(); // restarting = a new player and a new game: chats, SMS, hack lock, Snapchat task all reset
            window.location.href = withBase(`/play?${params.toString()}`);
        };

        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, []);

    return (
        <div id="app" className="play-app">
            <div className="game-stage">
                <div id="game-container"></div>
                <LeaveRoomButton />
                <ComputerButton />
                <BedButton />
                <OnlineWorldButton />
                <StoryDialogBox />
                <PetCatButton />
                <FullscreenButton />
                <NotificationBar />
            </div>
            {/* Sibling, not a child, of .game-stage: that div is CSS-scaled to
                fit the screen, and a transformed ancestor would become the
                containing block for this element's `position: fixed`,
                breaking its placement. Keeping it outside also means the
                joystick/button stay a constant touch size regardless of
                stage scale. */}
            <TouchControls />
        </div>
    );
}

export default PlayPage;
