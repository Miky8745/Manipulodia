import { useEffect, useState } from 'react';
import { EventBus } from '../game/EventBus';
import { isTaskDone, TASKS_CHANGED_EVENT } from '../ai/progress';
import { SECTIONS, internetQuestDone } from '../ai/sections';
import { GAMEMODE_KEY } from '../pages/GamemodePage';
import { CHALET_PENDING_KEY } from '../game/scenes/playdemo/introStory';

// Hidden while the story intro (picture + narrator + welcome) runs, during a mini-game / story scene (it comes back when the scene ends)
// and during the closing sequence.
export function TaskBanner ()
{
    // Story mode only: free play has no task banner.
    const [storyMode] = useState(() => { try { return localStorage.getItem(GAMEMODE_KEY) === 'pribehovka'; } catch { return false; } });
    const [visible, setVisible] = useState(() => { try { return localStorage.getItem(CHALET_PENDING_KEY) !== '1'; } catch { return true; } });
    const [outro, setOutro] = useState(false);
    const [miniGame, setMiniGame] = useState(false);
    const [, tick] = useState(0);

    useEffect(() => {
        const onIntroDone = () => setVisible(true);
        const onOutro = (on: boolean) => setOutro(on);
        EventBus.on('intro-done', onIntroDone);
        EventBus.on('outro-active', onOutro);
        EventBus.on('minigame-active', setMiniGame);
        const refresh = () => tick(n => n + 1);
        window.addEventListener(TASKS_CHANGED_EVENT, refresh);
        const id = window.setInterval(refresh, 1000); // tasks are stored in localStorage: re-read them every second
        return () => { EventBus.off('intro-done', onIntroDone); EventBus.off('outro-active', onOutro); EventBus.off('minigame-active', setMiniGame); window.removeEventListener(TASKS_CHANGED_EVENT, refresh); window.clearInterval(id); };
    }, []);

    const current = SECTIONS.find(t => (t.id === 'internet' ? !internetQuestDone() : !t.ids.every(isTaskDone)));
    if (!storyMode || !visible || outro || miniGame || !current) return null;

    // The internet task jumps through three steps in order, each contact living on its own app:
    // Eliška on Instagram, then Marek on WhatsApp, then the fake contest on SMS.
    let text = current.task;
    if (current.id === 'internet')
    {
        if (!isTaskDone('ig-eliska')) text = 'Popovídej si na Instagramu';
        else if (!isTaskDone('ig-marek')) text = 'Popovídej si na WhatsAppu';
        else text = 'Popovídej si přes SMS';
    }

    return <div key={`${current.id}-${text}`} className="task-banner">{text}</div>;
}
