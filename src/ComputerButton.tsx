import { useEffect, useState } from 'react';
import { EventBus } from './game/EventBus';
import '@fontsource/press-start-2p/latin-ext-400.css';
import '@fontsource/press-start-2p/latin-400.css';

export function ComputerButton ()
{
    const [visible, setVisible] = useState(false);

    useEffect(() => {
        const onComputerZone = (atComputer: boolean) => setVisible(atComputer);
        EventBus.on('computer-zone', onComputerZone);
        return () => { EventBus.off('computer-zone', onComputerZone); };
    }, []);

    if (!visible) return null;

    return (
        <button className="computer-button" onClick={() => { window.location.href = `/computerhouse${window.location.search}`; }}>
            Vstup do online světa
        </button>
    );
}
