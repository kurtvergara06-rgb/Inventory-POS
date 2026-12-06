import { router } from '@inertiajs/react';
import { useEffect, useState } from 'react';

// Keep mounted page state intact. Only genuine GET visits to another URL
// may show a workspace skeleton. Mutations and local interactions never do.
export function useNavigationSkeleton(currentUrl: string) {
    const [target, setTarget] = useState<string | null>(null);

    useEffect(() => {
        let active: object | null = null;
        let timer: ReturnType<typeof setTimeout> | undefined;

        function clear() {
            if (timer !== undefined) clearTimeout(timer);
            timer = undefined;
            setTarget(null);
        }

        const stopStart = router.on('start', (event) => {
            const visit = event.detail.visit;
            clear();
            active = visit;
            const next = visit.url.pathname + visit.url.search;
            const current = new URL(currentUrl, window.location.origin);
            // Same-page partial reloads and form requests keep their own UI.
            if (
                visit.method !== 'get' ||
                visit.url.pathname === current.pathname
            )
                return;
            // Suppress a flash on instant navigation; never delay real content.
            timer = setTimeout(() => {
                if (active === visit) setTarget(next);
            }, 120);
        });
        const stopFinish = router.on('finish', (event) => {
            if (active !== event.detail.visit) return;
            active = null;
            clear();
        });
        const stopNavigate = router.on('navigate', () => {
            active = null;
            clear();
        });

        return () => {
            stopStart();
            stopFinish();
            stopNavigate();
            if (timer !== undefined) clearTimeout(timer);
        };
    }, [currentUrl]);

    return target;
}
