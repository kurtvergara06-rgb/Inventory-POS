import { Form, Head, Link, usePage } from '@inertiajs/react';
import { BadgeCheck, Mail, Save, UserRound } from 'lucide-react';
import ProfileController from '@/actions/App/Http/Controllers/Settings/ProfileController';
import DeleteUser from '@/components/delete-user';
import InputError from '@/components/input-error';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useInitials } from '@/hooks/use-initials';
import { useWorkspacePreview } from '@/lib/workspace-preview';
import { edit } from '@/routes/profile';
import { send } from '@/routes/verification';

export default function Profile({
    mustVerifyEmail,
    status,
}: {
    mustVerifyEmail: boolean;
    status?: string;
}) {
    const {
        auth: { user },
    } = usePage().props;
    const { role, branches } = useWorkspacePreview();
    const getInitials = useInitials();
    const needsVerification =
        mustVerifyEmail && user.email_verified_at === null;

    return (
        <>
            <Head title="Profile settings" />
            <section
                aria-label="Account summary"
                className="flex flex-wrap items-center gap-4 rounded-xl border bg-card p-4 sm:p-6"
            >
                <Avatar className="size-14 border border-primary/20 sm:size-16">
                    <AvatarImage src={user.avatar} alt="" />
                    <AvatarFallback className="bg-primary/10 text-lg font-semibold text-primary">
                        {getInitials(user.name)}
                    </AvatarFallback>
                </Avatar>
                <div className="min-w-0 flex-1">
                    <h1 className="text-xl font-semibold tracking-tight break-words">
                        {user.name}
                    </h1>
                    <p className="mt-1 text-sm break-all text-muted-foreground">
                        {user.email}
                    </p>
                    <p className="mt-2 text-xs font-medium break-words text-muted-foreground">
                        {[role, ...branches.map((branch) => branch.name)].join(
                            ' · ',
                        )}
                    </p>
                </div>
                {user.email_verified_at && (
                    <span className="inline-flex items-center gap-1.5 rounded-md bg-primary/10 px-2.5 py-1.5 text-xs font-medium text-primary">
                        <BadgeCheck aria-hidden="true" className="size-4" />{' '}
                        Email verified
                    </span>
                )}
            </section>

            <section
                aria-labelledby="profile-details"
                className="rounded-xl border bg-card"
            >
                <header className="flex items-start gap-3 border-b px-4 py-4 sm:px-6">
                    <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary">
                        <UserRound aria-hidden="true" className="size-4" />
                    </span>
                    <div>
                        <h2
                            id="profile-details"
                            className="text-sm font-semibold"
                        >
                            Profile details
                        </h2>
                        <p className="mt-0.5 text-sm text-muted-foreground">
                            Update the name and email address on your account.
                        </p>
                    </div>
                </header>
                <Form
                    {...ProfileController.update.form()}
                    options={{ preserveScroll: true }}
                >
                    {({ processing, errors }) => (
                        <>
                            <div className="grid gap-4 px-4 py-5 sm:grid-cols-2 sm:px-6">
                                <div className="grid content-start gap-2">
                                    <Label htmlFor="name">Name</Label>
                                    <Input
                                        id="name"
                                        name="name"
                                        className="h-10 bg-background"
                                        defaultValue={user.name}
                                        required
                                        autoComplete="name"
                                        aria-invalid={!!errors.name}
                                    />
                                    <InputError message={errors.name} />
                                </div>
                                <div className="grid content-start gap-2">
                                    <Label htmlFor="email">Email address</Label>
                                    <Input
                                        id="email"
                                        name="email"
                                        type="email"
                                        className="h-10 bg-background"
                                        defaultValue={user.email}
                                        required
                                        autoComplete="username"
                                        aria-invalid={!!errors.email}
                                    />
                                    <InputError message={errors.email} />
                                </div>
                                {needsVerification && (
                                    <div className="flex items-start gap-2.5 rounded-lg border bg-background p-3 text-sm sm:col-span-2">
                                        <Mail
                                            aria-hidden="true"
                                            className="mt-0.5 size-4 shrink-0 text-muted-foreground"
                                        />
                                        <div>
                                            <p className="font-medium">
                                                Verify your email address
                                            </p>
                                            <Link
                                                href={send()}
                                                as="button"
                                                className="mt-1 text-primary underline underline-offset-4"
                                            >
                                                Resend verification email
                                            </Link>
                                            {status ===
                                                'verification-link-sent' && (
                                                <p
                                                    role="status"
                                                    className="mt-2 text-muted-foreground"
                                                >
                                                    A new verification link was
                                                    sent.
                                                </p>
                                            )}
                                        </div>
                                    </div>
                                )}
                            </div>
                            <footer className="flex justify-end border-t px-4 py-3 sm:px-6">
                                <Button
                                    type="submit"
                                    disabled={processing}
                                    data-test="update-profile-button"
                                >
                                    <Save aria-hidden="true" />{' '}
                                    {processing ? 'Saving…' : 'Save changes'}
                                </Button>
                            </footer>
                        </>
                    )}
                </Form>
            </section>

            <DeleteUser />
        </>
    );
}

Profile.layout = { breadcrumbs: [{ title: 'Profile settings', href: edit() }] };
