import { PlayDemo } from './scenes/PlayDemo';
import { AUTO, Game, Types } from 'phaser';

const config: Types.Core.GameConfig = {
    type: AUTO,
    width: 1024,
    height: 768,
    parent: 'game-container',
    backgroundColor: '#0b1a2b',
    scene: [
        PlayDemo
    ]
};

const StartPlayGame = (parent: string) => {
    return new Game({ ...config, parent });
}

export default StartPlayGame;
