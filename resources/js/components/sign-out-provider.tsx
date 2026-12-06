import { createContext, useContext, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { router } from '@inertiajs/react';
import { LogOut } from 'lucide-react';
import { toast } from 'sonner';
import ConfirmationDialog from '@/components/confirmation-dialog';
import { useMobileNavigation } from '@/hooks/use-mobile-navigation';
import { logout } from '@/routes';
const SignOutContext = createContext<(() => void) | null>(null);
export function useSignOut() {
    const request = useContext(SignOutContext);
    if (!request) throw new Error('Sign-out confirmation provider is missing.');
    return request;
}
export function SignOutProvider({ children }: { children: ReactNode }) {
    const [open, setOpen] = useState(false);
    const [processing, setProcessing] = useState(false);
    const submitting = useRef(false);
    const cleanup = useMobileNavigation();
    function confirm() {
        if (submitting.current) return;
        submitting.current = true;
        setProcessing(true);
        cleanup();
        router.flushAll();
        router.post(
            logout().url,
            {},
            {
                onSuccess: () => setOpen(false),
                onError: () =>
                    toast.error('Unable to sign out. Please try again.'),
                onFinish: () => {
                    submitting.current = false;
                    setProcessing(false);
                },
            },
        );
    }
    return (
        <SignOutContext.Provider
            value={() => {
                if (!submitting.current) setOpen(true);
            }}
        >
            {children}
            <ConfirmationDialog
                icon={LogOut}
                open={open}
                processing={processing}
                title="Sign out of your account?"
                description="Your session will end. Any unsaved changes or unheld POS cart will be lost."
                cancelLabel="Stay signed in"
                confirmLabel={processing ? 'Signing out…' : 'Sign out'}
                onCancel={() => {
                    if (!submitting.current) setOpen(false);
                }}
                onConfirm={confirm}
            />
        </SignOutContext.Provider>
    );
}
