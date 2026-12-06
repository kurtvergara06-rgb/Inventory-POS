import { Link, usePage } from '@inertiajs/react';
import {
    ChevronRight,
    ShieldCheck,
    SlidersHorizontal,
    UserRound,
} from 'lucide-react';
import type { PropsWithChildren } from 'react';
import { useCurrentUrl } from '@/hooks/use-current-url';
import { cn } from '@/lib/utils';
import { edit as editAppearance } from '@/routes/appearance';
import { edit } from '@/routes/profile';
import { edit as editSecurity } from '@/routes/security';

const sections = [
    { label: 'My profile', href: edit(), Icon: UserRound },
    {
        label: 'Password & security',
        href: editSecurity(),
        Icon: ShieldCheck,
        confirmation: 'settings/confirm-security',
    },
    {
        label: 'Personal preferences',
        href: editAppearance(),
        Icon: SlidersHorizontal,
    },
];

export default function SettingsLayout({ children }: PropsWithChildren) {
    const { component } = usePage();
    const { isCurrentOrParentUrl } = useCurrentUrl();

    return (
        <div className="mx-auto w-full max-w-[1360px] space-y-6 px-4 py-6 sm:px-6 lg:space-y-8 lg:px-8 lg:py-8">
            <header className="border-b pb-5">
                <p className="text-2xl font-semibold tracking-tight sm:text-3xl">
                    Personal settings
                </p>
                <p className="mt-1.5 text-sm text-muted-foreground">
                    Manage your account, sign-in security, and workspace
                    preferences.
                </p>
            </header>
            <div className="grid items-start gap-5 lg:grid-cols-[228px_minmax(0,1fr)] xl:gap-8">
                <nav
                    aria-label="Personal settings"
                    className="grid gap-1 rounded-xl border bg-card p-1.5 sm:grid-cols-3 lg:sticky lg:top-4 lg:grid-cols-1"
                >
                    {sections.map(({ label, href, Icon, confirmation }) => {
                        const active =
                            isCurrentOrParentUrl(href) ||
                            component === confirmation;
                        return (
                            <Link
                                key={label}
                                href={href}
                                aria-current={active ? 'page' : undefined}
                                className={cn(
                                    'flex min-h-11 items-center gap-2 rounded-lg px-2.5 text-sm transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring lg:gap-3 lg:px-3',
                                    active
                                        ? 'bg-primary/10 font-medium text-primary'
                                        : 'text-muted-foreground hover:bg-accent hover:text-foreground',
                                )}
                            >
                                <Icon
                                    aria-hidden="true"
                                    className="size-4 shrink-0"
                                />
                                <span className="min-w-0">{label}</span>
                                {active && (
                                    <ChevronRight
                                        aria-hidden="true"
                                        className="ml-auto hidden size-4 shrink-0 lg:block"
                                    />
                                )}
                            </Link>
                        );
                    })}
                </nav>
                <div className="min-w-0 space-y-5">{children}</div>
            </div>
        </div>
    );
}
