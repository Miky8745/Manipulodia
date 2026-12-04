import { useState } from 'react';
import { PHOTOS, personInfo } from './content';
import { creditFor } from '../instagram/media';

export function PhotosApp ()
{
    const [open, setOpen] = useState<number | null>(null);
    const photo = open === null ? null : PHOTOS[open];

    return (
        <>
            <div className="ph-grid">
                {PHOTOS.map((p, i) => <button key={`${p.id}-${p.kind}`} onClick={() => setOpen(i)}><img src={p.url} alt="" loading="lazy" /></button>)}
            </div>
            {photo && (
                <div className="ph-lightbox" onClick={() => setOpen(null)}>
                    <img src={photo.url} alt="" />
                    <p>{personInfo(photo.id).name}</p>
                    <p className="app-credit">{creditFor(photo.id, photo.kind)}</p>
                </div>
            )}
        </>
    );
}
