import '@fontsource/press-start-2p/latin-ext-400.css';
import '@fontsource/press-start-2p/latin-400.css';
import internetUrl from './sprites/environments/internet.jpg';

function ComputerHousePage()
{
    // Keep the player's chosen character/nickname so the game resumes as them.
    const backToHouse = () => {
        const params = new URLSearchParams(window.location.search);
        params.set('dum', '1');
        window.location.href = `/play?${params.toString()}`;
    };

    return (
        <div id="app" className="computerhouse-app">
            <img className="computerhouse-screen" src={internetUrl} alt="Internet" />
            <button type="button" className="computerhouse-back" onClick={backToHouse}>
                Zpět do domu
            </button>
        </div>
    );
}

export default ComputerHousePage;
