import { useMemo } from 'react';
import { joinUrl, qrDataUrl } from './trida';

function TridaQr ({ trida }: { trida: string })
{
    const src = useMemo(() => qrDataUrl(joinUrl(trida)), [trida]);

    return (
        <div className="trida-box">
            <img className="trida-qr" src={src} alt={`QR kód třídy ${trida}`} />
            <div className="trida-code-label">Kód třídy</div>
            <div className="trida-code">{trida}</div>
        </div>
    );
}

export default TridaQr;
