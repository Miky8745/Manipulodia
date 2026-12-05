import { useEffect, useRef, useState } from 'react';

// Top row, in place of a number row: the most common Czech diacritic letters,
// directly accessible without any mode switch (ů is the one consonant-free
// letter the dead keys below can't produce).
const ROW_DIACRITICS = ['ě', 'š', 'č', 'ř', 'ž', 'ý', 'á', 'í', 'é', 'ů'];

const ROWS_BASE = [
    ['q', 'w', 'e', 'r', 't', 'y', 'u', 'i', 'o', 'p'],
    ['a', 's', 'd', 'f', 'g', 'h', 'j', 'k', 'l'],
    ['z', 'x', 'c', 'v', 'b', 'n', 'm'],
];

const PUNCTUATION = ['.', ',', '?', '!'];

// Dead keys: press the mark, then a base letter, to get the accented version
// (same two-step idea as a real Czech keyboard). Falls back to the plain
// letter if that letter has no accented form under the chosen mark.
const CARON_MAP: Record<string, string> = { c: 'č', s: 'š', z: 'ž', r: 'ř', e: 'ě', d: 'ď', t: 'ť', n: 'ň' };
const ACUTE_MAP: Record<string, string> = { a: 'á', e: 'é', i: 'í', o: 'ó', u: 'ú', y: 'ý' };

// Holding backspace deletes repeatedly instead of needing one tap per character.
const BACKSPACE_REPEAT_DELAY_MS = 400;
const BACKSPACE_REPEAT_INTERVAL_MS = 60;

interface VirtualKeyboardProps
{
    onChar: (char: string) => void;
    onBackspace: () => void;
    onEnter: () => void;
    disabled?: boolean;
}

/**
 * In-game on-screen keyboard for touch devices, used instead of focusing a
 * real `<input>` on mobile: focusing a real field summons the OS's native
 * keyboard, which resizes the viewport and breaks the rotated "force
 * landscape" stage layout (see the `play-app` media query in style.css).
 * This keyboard is just buttons, so nothing ever triggers that native UI.
 */
export function VirtualKeyboard ({ onChar, onBackspace, onEnter, disabled }: VirtualKeyboardProps)
{
    const [shift, setShift] = useState(false);
    const [mark, setMark] = useState<'caron' | 'acute' | null>(null);
    const repeatTimer = useRef<{ delay: number, interval: number } | null>(null);

    const applyMark = (key: string) => {
        if (mark === 'caron') return CARON_MAP[key] ?? key;
        if (mark === 'acute') return ACUTE_MAP[key] ?? key;
        return key;
    };

    const pressChar = (key: string) => {
        onChar(shift ? applyMark(key).toUpperCase() : applyMark(key));
        setShift(false);
        setMark(null);
    };

    const startBackspaceRepeat = () => {
        stopBackspaceRepeat();
        onBackspace();
        const delay = window.setTimeout(() => {
            const interval = window.setInterval(onBackspace, BACKSPACE_REPEAT_INTERVAL_MS);
            repeatTimer.current = { ...repeatTimer.current!, interval };
        }, BACKSPACE_REPEAT_DELAY_MS);
        repeatTimer.current = { delay, interval: 0 };
    };
    const stopBackspaceRepeat = () => {
        if (!repeatTimer.current) return;
        window.clearTimeout(repeatTimer.current.delay);
        window.clearInterval(repeatTimer.current.interval);
        repeatTimer.current = null;
    };
    useEffect(() => stopBackspaceRepeat, []);
    useEffect(() => { if (disabled) stopBackspaceRepeat(); }, [disabled]);

    return (
        <div className="virtual-keyboard">
            <div className="virtual-keyboard-row">
                {ROW_DIACRITICS.map(key => (
                    <button
                        key={key}
                        type="button"
                        className="virtual-key"
                        disabled={disabled}
                        onClick={() => pressChar(key)}
                    >
                        {shift ? key.toUpperCase() : key}
                    </button>
                ))}
            </div>
            {ROWS_BASE.map((row, i) => (
                <div className="virtual-keyboard-row" key={i}>
                    {row.map(key => (
                        <button
                            key={key}
                            type="button"
                            className="virtual-key"
                            disabled={disabled}
                            onClick={() => pressChar(key)}
                        >
                            {shift ? applyMark(key).toUpperCase() : applyMark(key)}
                        </button>
                    ))}
                </div>
            ))}
            <div className="virtual-keyboard-row">
                <button
                    type="button"
                    className={`virtual-key virtual-key-wide ${shift ? 'virtual-key-active' : ''}`}
                    disabled={disabled}
                    onClick={() => setShift(s => !s)}
                >
                    ⇧
                </button>
                <button
                    type="button"
                    className={`virtual-key virtual-key-wide ${mark === 'caron' ? 'virtual-key-active' : ''}`}
                    disabled={disabled}
                    onClick={() => setMark(m => (m === 'caron' ? null : 'caron'))}
                >
                    ˇ
                </button>
                <button
                    type="button"
                    className={`virtual-key virtual-key-wide ${mark === 'acute' ? 'virtual-key-active' : ''}`}
                    disabled={disabled}
                    onClick={() => setMark(m => (m === 'acute' ? null : 'acute'))}
                >
                    ´
                </button>
                <button
                    type="button"
                    className="virtual-key virtual-key-wide"
                    disabled={disabled}
                    onPointerDown={startBackspaceRepeat}
                    onPointerUp={stopBackspaceRepeat}
                    onPointerLeave={stopBackspaceRepeat}
                >
                    ⌫
                </button>
            </div>
            <div className="virtual-keyboard-row">
                {PUNCTUATION.map(key => (
                    <button
                        key={key}
                        type="button"
                        className="virtual-key"
                        disabled={disabled}
                        onClick={() => onChar(key)}
                    >
                        {key}
                    </button>
                ))}
            </div>
            <div className="virtual-keyboard-row">
                <button
                    type="button"
                    className="virtual-key virtual-key-space"
                    disabled={disabled}
                    onClick={() => onChar(' ')}
                >
                    mezerník
                </button>
                <button
                    type="button"
                    className="virtual-key virtual-key-enter"
                    disabled={disabled}
                    onClick={onEnter}
                >
                    Odeslat
                </button>
            </div>
        </div>
    );
}
