import { useLayoutEffect, useRef } from 'react';
import StartPlayGame from './game/playMain';
import { GameConsole } from './GameConsole';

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
            <div id="game-container"></div>
            <GameConsole />
        </div>
    );
}

export default PlayPage;
