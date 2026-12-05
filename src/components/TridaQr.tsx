import { useEffect, useMemo, useState } from 'react';
import { joinUrl, qrDataUrl } from '../lib/trida';

// Small QR + code; the button (or a click on the QR) shows it maximised over the whole screen for the projector.
function TridaQr ({ trida }: { trida: string })
{
    const src = useMemo(() => qrDataUrl(joinUrl(trida)), [trida]);
    const [velke, setVelke] = useState(false);

    useEffect(() => {
        if (!velke) return;
        document.documentElement.requestFullscreen?.().catch(() => undefined);
        const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setVelke(false); };
        // Leaving the browser fullscreen with Esc also closes the overlay.
        const onFs = () => { if (!document.fullscreenElement) setVelke(false); };
        window.addEventListener('keydown', onKey);
        document.addEventListener('fullscreenchange', onFs);
        return () => {
            window.removeEventListener('keydown', onKey);
            document.removeEventListener('fullscreenchange', onFs);
            if (document.fullscreenElement) document.exitFullscreen?.().catch(() => undefined);
        };
    }, [velke]);

    return (
        <>
            <div className="trida-box">
                <img className="trida-qr trida-qr-click" src={src} alt={`QR kód třídy ${trida}`} onClick={() => setVelke(true)} />
                <div className="trida-code-label">Kód třídy</div>
                <div className="trida-code">{trida}</div>
                <button type="button" className="button trida-max-btn" onClick={() => setVelke(true)}>Zvětšit na celou obrazovku</button>
            </div>

            {velke && (
                <div className="trida-overlay" onClick={() => setVelke(false)}>
                    <img className="trida-overlay-qr" src={src} alt={`QR kód třídy ${trida}`} />
                    <div className="trida-overlay-code">{trida}</div>
                    <div className="trida-overlay-hint">Klikni nebo stiskni Esc pro zavření</div>
                </div>
            )}
        </>
    );
}

export default TridaQr;
