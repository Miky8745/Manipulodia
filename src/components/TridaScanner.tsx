import { useEffect, useRef, useState } from 'react';
import { tridaFromScanned } from '../lib/trida';

interface BarcodeDetectorLike { detect (source: HTMLVideoElement): Promise<{ rawValue: string }[]> }
declare const BarcodeDetector: (new (opts: { formats: string[] }) => BarcodeDetectorLike) | undefined;

export const canScanQr = typeof navigator !== 'undefined' && !!navigator.mediaDevices?.getUserMedia && typeof BarcodeDetector !== 'undefined';

function TridaScanner ({ onCode, onClose }: { onCode: (trida: string) => void; onClose: () => void })
{
    const videoRef = useRef<HTMLVideoElement>(null);
    const [chyba, setChyba] = useState<string | null>(null);

    useEffect(() => {
        let alive = true;
        let stream: MediaStream | null = null;
        let timer = 0;

        (async () => {
            try
            {
                stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
                if (!alive) { stream.getTracks().forEach(t => t.stop()); return; }
                const video = videoRef.current!;
                video.srcObject = stream;
                await video.play();
                const detector = new BarcodeDetector!({ formats: ['qr_code'] });
                const tick = async () => {
                    if (!alive) return;
                    try
                    {
                        const found = await detector.detect(video);
                        const code = found.length ? tridaFromScanned(found[0].rawValue) : '';
                        if (code) { onCode(code); return; }
                    }
                    catch { /* frame not ready */ }
                    timer = window.setTimeout(tick, 250);
                };
                tick();
            }
            catch
            {
                if (alive) setChyba('Kameru se nepodařilo spustit. Zadej kód ručně.');
            }
        })();

        return () => {
            alive = false;
            window.clearTimeout(timer);
            stream?.getTracks().forEach(t => t.stop());
        };
    }, [onCode]);

    return (
        <div className="trida-scanner">
            {chyba ? <p className="ucitel-chyba">{chyba}</p> : <video ref={videoRef} className="trida-video" muted playsInline />}
            <button type="button" className="button ucitel-start" onClick={onClose}>Zavřít kameru</button>
        </div>
    );
}

export default TridaScanner;
