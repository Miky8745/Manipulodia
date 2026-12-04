import { useEffect, type RefObject } from 'react';

// Keeps the message field ready for typing: focused when the conversation opens, focused again after
// a reply arrives (a disabled field loses focus), and any key typed elsewhere on the page goes into it.
export function useTypeToFocus (input: RefObject<HTMLInputElement | null>, enabled: boolean, disabled: boolean)
{
    useEffect(() => {
        if (enabled && !disabled) input.current?.focus();
    }, [input, enabled, disabled]);

    useEffect(() => {
        if (!enabled) return;

        const onKey = (e: KeyboardEvent) =>
        {
            if (e.ctrlKey || e.metaKey || e.altKey || e.key.length !== 1) return;
            const target = document.activeElement;
            if (target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement) return;
            if (!disabled) input.current?.focus();
        };

        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [input, enabled, disabled]);
}
