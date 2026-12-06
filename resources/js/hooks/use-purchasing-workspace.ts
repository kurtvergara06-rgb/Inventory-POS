import { RequestAttempt } from '@/lib/request-attempt';
import { router, usePage } from '@inertiajs/react';
import { useRef } from 'react';
import { toast } from 'sonner';
import type { Data, Supplier } from '@/lib/purchasing-demo';
import { useInventoryWorkspace } from '@/hooks/use-inventory-workspace';

type Action = {
    kind: 'request' | 'review' | 'order' | 'approve' | 'receive';
    id?: string;
    sku?: string;
};
export function usePurchasingWorkspace() {
    const { serverPurchasing } = usePage<{ serverPurchasing: Data }>().props;
    const inventory = useInventoryWorkspace();
    const pending = useRef(false),
        attempt = useRef(new RequestAttempt());
    async function command(action: string, payload: object) {
        if (pending.current) throw new Error('A save is already in progress.');
        pending.current = true;
        try {
            const requestKey = attempt.current.begin(
                'POST /purchasing-api/' + action,
                payload,
            );
            const token = document.cookie
                .split('; ')
                .find((item) => item.startsWith('XSRF-TOKEN='))
                ?.slice(11);
            const response = await fetch('/purchasing-api/' + action, {
                method: 'POST',
                credentials: 'same-origin',
                headers: {
                    'Content-Type': 'application/json',
                    Accept: 'application/json',
                    'X-Requested-With': 'XMLHttpRequest',
                    ...(token
                        ? { 'X-XSRF-TOKEN': decodeURIComponent(token) }
                        : {}),
                },
                body: JSON.stringify({ ...payload, requestKey }),
            });
            if (
                !response.headers
                    .get('Content-Type')
                    ?.includes('application/json')
            )
                throw new Error('Refresh and sign in again before saving.');
            const result: unknown = await response.json();
            if (!response.ok) {
                attempt.current.rejected(response.status);
                const error = result as {
                    message?: string;
                    errors?: Record<string, string[]>;
                };
                throw new Error(
                    Object.values(error.errors ?? {}).flat()[0] ??
                        error.message ??
                        'Unable to save purchasing changes.',
                );
            }
            attempt.current.completed();
            toast.success('Purchasing changes saved to PostgreSQL.');
            await new Promise<void>((resolve) =>
                router.get(
                    window.location.href,
                    {},
                    {
                        preserveState: false,
                        preserveScroll: true,
                        replace: true,
                        onFinish: () => resolve(),
                    },
                ),
            );
            return result as Data;
        } catch (error) {
            toast.error(
                error instanceof Error
                    ? error.message
                    : 'Unable to save purchasing changes.',
            );
            throw error;
        } finally {
            pending.current = false;
        }
    }
    async function save(action: Action, next: Data) {
        switch (action.kind) {
            case 'request': {
                const row = action.id
                    ? next.requests.find((row) => row.id === action.id)
                    : next.requests.find(
                          (row) =>
                              !serverPurchasing.requests.some(
                                  (old) => old.id === row.id,
                              ),
                      );
                if (!row) throw new Error('Request no longer exists.');
                return command('request', { ...row, id: action.id });
            }
            case 'review': {
                const row = next.requests.find((row) => row.id === action.id);
                if (!row) throw new Error('Request no longer exists.');
                return command('review', {
                    id: row.id,
                    decision: row.status,
                    remarks: row.review,
                });
            }
            case 'order': {
                const row = next.orders.find(
                    (row) =>
                        !serverPurchasing.orders.some(
                            (old) => old.id === row.id,
                        ),
                );
                if (!row) throw new Error('No new order found.');
                return command('order', row);
            }
            case 'approve':
                return command('approve', { id: action.id });
            case 'receive': {
                const row = next.receipts.find(
                    (row) =>
                        !serverPurchasing.receipts.some(
                            (old) => old.id === row.id,
                        ),
                );
                if (!row) throw new Error('No new delivery found.');
                return command('receive', row);
            }
        }
    }
    return {
        ...inventory,
        load: () => serverPurchasing,
        save,
        product: (sku: string) =>
            inventory.loadCatalog().find((product) => product.sku === sku),
        saveSupplier: (supplier: Supplier) =>
            command('supplier', {
                ...supplier,
                id: serverPurchasing.supplierRecords.some(
                    (row) => row.id === supplier.id,
                )
                    ? supplier.id
                    : undefined,
            }),
    };
}
