import { Head, Link, usePage } from '@inertiajs/react';
import { ArrowLeft, LockKeyhole } from 'lucide-react';
import ConfirmPasswordForm from '@/components/confirm-password-form';
import { Button } from '@/components/ui/button';
import { UserInfo } from '@/components/user-info';
import { useWorkspacePreview } from '@/lib/workspace-preview';
import { edit as editProfile } from '@/routes/profile';
import { edit as editSecurity } from '@/routes/security';

export default function ConfirmSecurity() {
    const { auth } = usePage().props;
    const { role, branches } = useWorkspacePreview();
    const assignment = [role, ...branches.map((branch) => branch.name)].join(
        ' · ',
    );

    return (
        <>
            <Head title="Confirm access to security settings" />
            <div className="@container">
                <section
                    className="grid overflow-hidden rounded-xl border bg-card @min-[680px]:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]"
                    aria-labelledby="confirm-security-title"
                >
                    <header className="flex min-w-0 flex-col justify-between gap-5 border-t-2 border-b border-t-primary/60 bg-primary/[0.04] p-5 sm:p-7 @min-[680px]:border-r @min-[680px]:border-b-0">
                        <div>
                            <span className="mb-4 grid size-11 place-items-center rounded-xl border border-primary/20 bg-primary/10 text-primary">
                                <LockKeyhole
                                    aria-hidden="true"
                                    className="size-5"
                                />
                            </span>
                            <h1
                                id="confirm-security-title"
                                className="text-2xl font-semibold tracking-tight"
                            >
                                Confirm your identity
                            </h1>
                            <p className="mt-2 max-w-sm text-sm leading-relaxed text-muted-foreground">
                                Verify your account before changing your
                                password or sign-in settings.
                            </p>
                        </div>
                        {auth.user && (
                            <div
                                className="rounded-lg border bg-background/80 p-3"
                                aria-label="Signed-in account"
                            >
                                <div className="flex min-w-0 items-center gap-3">
                                    <UserInfo user={auth.user} showEmail />
                                </div>
                                <p className="mt-2 pl-11 text-xs font-medium break-words text-muted-foreground">
                                    {assignment}
                                </p>
                            </div>
                        )}
                    </header>
                    <div className="flex min-w-0 flex-col justify-center gap-4 bg-background p-5 sm:p-7">
                        <ConfirmPasswordForm />
                        <Button
                            asChild
                            variant="ghost"
                            size="sm"
                            className="-ml-2.5 self-start text-muted-foreground"
                        >
                            <Link href={editProfile()}>
                                <ArrowLeft aria-hidden="true" /> Back to my
                                profile
                            </Link>
                        </Button>
                    </div>
                </section>
            </div>
        </>
    );
}

ConfirmSecurity.layout = {
    breadcrumbs: [{ title: 'Password & security', href: editSecurity() }],
};
