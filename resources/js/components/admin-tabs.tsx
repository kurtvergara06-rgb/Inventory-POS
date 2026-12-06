import { Link } from '@inertiajs/react';
import { adminSection } from '@/lib/admin-navigation';
import { useWorkspacePreview } from '@/lib/workspace-preview';
export default function AdminTabs({ path }: { path: string }) {
    const { role } = useWorkspacePreview();
    const section = adminSection(path);
    if (!section || role !== 'Administrator') return null;
    return (
        <nav
            aria-label={section.title + ' sections'}
            className="flex gap-5 overflow-x-auto border-b border-border"
        >
            {section.tabs.map((tab) => (
                <Link
                    key={tab.href}
                    href={tab.href}
                    aria-current={tab.href === path ? 'page' : undefined}
                    className={
                        'shrink-0 border-b-2 px-1 pt-1 pb-3 text-sm font-medium transition-colors ' +
                        (tab.href === path
                            ? 'border-primary text-primary'
                            : 'border-transparent text-muted-foreground hover:text-foreground')
                    }
                >
                    {tab.label}
                </Link>
            ))}
        </nav>
    );
}
