import { Head, Link, usePage } from '@inertiajs/react';
import { Boxes } from 'lucide-react';
import { dashboard, login } from '@/routes';

export default function Welcome() {
    const { auth } = usePage().props;
    return (
        <main className="flex min-h-dvh flex-col items-center justify-center gap-5 bg-background p-6 text-foreground">
            <Head title="Precision Commerce" />
            <Boxes size={40} className="text-primary" />
            <h1 className="text-2xl font-semibold">Precision Commerce</h1>
            <Link
                href={auth.user ? dashboard() : login()}
                className="rounded-md bg-primary px-5 py-3 text-primary-foreground"
            >
                {auth.user ? 'Open workspace' : 'Sign in'}
            </Link>
        </main>
    );
}
