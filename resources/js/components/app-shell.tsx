import { usePage } from '@inertiajs/react';
import { useState } from 'react';
import type { ReactNode } from 'react';
import { SidebarProvider } from '@/components/ui/sidebar';
import type { AppVariant } from '@/types';

type Props = {
    children: ReactNode;
    variant?: AppVariant;
};

export function AppShell({ children, variant = 'sidebar' }: Props) {
    const page = usePage();
    const isPos = page.component === 'pos';
    const [preference,setPreference] = useState<boolean>(page.props.sidebarOpen);
    const [posPreference,setPosPreference] = useState<{active:boolean;open:boolean}>({active:isPos,open:false});
    if (posPreference.active !== isPos) setPosPreference({active:isPos,open:false});
    const isOpen = isPos ? (posPreference.active && posPreference.open) : preference;

    if (variant === 'header') {
        return (
            <div className="flex min-h-screen w-full flex-col">{children}</div>
        );
    }

    return <SidebarProvider open={isOpen} onOpenChange={open=>{if(isPos)setPosPreference({active:true,open});else setPreference(open);}}>{children}</SidebarProvider>;
}
