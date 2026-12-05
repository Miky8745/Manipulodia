import { useState } from 'react';

const ROWS_BASE = [
    ['q', 'w', 'e', 'r', 't', 'y', 'u', 'i', 'o', 'p'],
    ['a', 's', 'd', 'f', 'g', 'h', 'j', 'k', 'l'],
    ['z', 'x', 'c', 'v', 'b', 'n', 'm'],
];

// Czech diacritics, the only characters the base QWERTY layout can't type.
const ROWS_DIACRITICS = [
    ['á', 'č', 'ď', 'é', 'ě', 'í', 'ň'],
    ['ó', 'ř', 'š', 'ť', 'ú', 'ů', 'ý', 'ž'],
];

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
    const [diacritics, setDiacritics] = useState(false);

    const rows = diacritics ? ROWS_DIACRITICS : ROWS_BASE;

    const pressChar = (key: string) => {
        onChar(shift ? key.toUpperCase() : key);
        setShift(false);
    };

    return (
        <div className="virtual-keyboard">
            {rows.map((row, i) => (
                <div className="virtual-keyboard-row" key={i}>
                    {row.map(key => (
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
            ))}
            <div className="virtual-keyboard-row">
                {!diacritics && (
                    <button
                        type="button"
                        className={`virtual-key virtual-key-wide ${shift ? 'virtual-key-active' : ''}`}
                        disabled={disabled}
                        onClick={() => setShift(s => !s)}
                    >
                        ⇧
                    </button>
                )}
                <button
                    type="button"
                    className={`virtual-key virtual-key-wide ${diacritics ? 'virtual-key-active' : ''}`}
                    disabled={disabled}
                    onClick={() => setDiacritics(d => !d)}
                >
                    {diacritics ? 'ABC' : 'ÁČŠ'}
                </button>
                <button
                    type="button"
                    className="virtual-key virtual-key-wide"
                    disabled={disabled}
                    onClick={onBackspace}
                >
                    ⌫
                </button>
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
