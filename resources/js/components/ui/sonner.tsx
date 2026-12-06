import { useEffect, useState } from 'react';
import type { CSSProperties } from 'react';
import { useFlashToast } from '@/hooks/use-flash-toast';
import { useAppearance } from '@/hooks/use-appearance';
import { Toaster as Sonner, type ToasterProps } from 'sonner';

const dismissalDuration = 4000;

function Toaster({ className, style, ...props }: ToasterProps) {
    const { appearance } = useAppearance();
    const [hidden, setHidden] = useState(false);

    useFlashToast();

    useEffect(() => {
        const sync = () => setHidden(document.hidden);
        sync();
        document.addEventListener('visibilitychange', sync);
        return () => document.removeEventListener('visibilitychange', sync);
    }, []);

    return (
        <Sonner
            {...props}
            theme={appearance}
            className={['toaster group commerce-toaster', hidden && 'commerce-toaster-paused', className].filter(Boolean).join(' ')}
            position="top-right"
            duration={dismissalDuration}
            richColors={false}
            closeButton
            style={
                {
                    ...style,
                    '--normal-bg': 'var(--card)',
                    '--normal-text': 'var(--card-foreground)',
                    '--normal-border': 'var(--border)',
                    '--commerce-toast-duration': dismissalDuration + 'ms',
                } as CSSProperties
            }
        />
    );
}

export { Toaster };
