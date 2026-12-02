import { Link, router } from '@inertiajs/react';
import { LogOut, UserRound, ShieldCheck, SlidersHorizontal } from 'lucide-react';
import {
    DropdownMenuGroup,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuSeparator,
} from '@/components/ui/dropdown-menu';
import { UserInfo } from '@/components/user-info';
import { useMobileNavigation } from '@/hooks/use-mobile-navigation';
import { logout } from '@/routes';
import { edit } from '@/routes/profile';
import { edit as editSecurity } from '@/routes/security';
import { edit as editAppearance } from '@/routes/appearance';
import { useWorkspacePreview } from '@/lib/workspace-preview';
import type { User } from '@/types';

type Props = {
    user: User;
};

export function UserMenuContent({ user }: Props) {
    const cleanup = useMobileNavigation();
    const { role } = useWorkspacePreview();

    const handleLogout = () => {
        cleanup();
        router.flushAll();
    };

    return (
        <>
            <DropdownMenuLabel className="p-0 font-normal">
                <div className="flex items-center gap-2 px-2 py-2.5 text-left text-sm">
                    <UserInfo user={user} showEmail={true} subtitle={role + ' · Preview'} />
                </div>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuGroup>
                {[
                    { title: 'My profile', icon: UserRound, href: edit() },
                    { title: 'Password & security', icon: ShieldCheck, href: editSecurity() },
                    { title: 'Personal preferences', icon: SlidersHorizontal, href: editAppearance() },
                ].map(({ title, icon: Icon, href }) => (
                    <DropdownMenuItem key={title} asChild>
                        <Link className="w-full cursor-pointer py-2" href={href} onClick={cleanup}>
                            <Icon className="mr-1 size-4" />{title}
                        </Link>
                    </DropdownMenuItem>
                ))}
            </DropdownMenuGroup>
            <DropdownMenuSeparator />
            <DropdownMenuItem asChild variant="destructive">
                <Link
                    className="block w-full cursor-pointer"
                    href={logout()}
                    as="button"
                    onClick={handleLogout}
                    data-test="logout-button"
                >
                    <LogOut className="mr-2" />
                    Sign out
                </Link>
            </DropdownMenuItem>
        </>
    );
}
