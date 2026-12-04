import { useLayoutEffect, useRef } from 'react';
import StartPlayGame from './game/playMain';
import { GameConsole } from './GameConsole';
import { LeaveRoomButton } from './LeaveRoomButton';
import { ComputerButton } from './ComputerButton';
import { OnlineWorldButton } from './OnlineWorldButton';

function PlayPage()
{
    const game = useRef<Phaser.Game | null>(null);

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

    return (
        <div id="app" className="play-app">
            <div className="game-stage">
                <div id="game-container"></div>
                <LeaveRoomButton />
                <ComputerButton />
                <OnlineWorldButton />
                <GameConsole />
            </div>
        </div>
    );
}

export default PlayPage;
