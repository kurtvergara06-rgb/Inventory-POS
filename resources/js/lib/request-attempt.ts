import { createRequestKey } from '@/lib/request-key';
function canonical(value: unknown): unknown {
    if (Array.isArray(value)) return value.map(canonical);
    if (value !== null && typeof value === 'object')
        return Object.fromEntries(
            Object.entries(value)
                .sort(([a], [b]) => a.localeCompare(b))
                .map(([key, item]) => [key, canonical(item)]),
        );
    return value;
}
// Retry state is local to the mounted form; PostgreSQL remains the write authority.
export class RequestAttempt {
    private attempt: { key: string; signature: string } | null = null;
    begin(operation: string, payload: object): string {
        const signature =
            operation +
            '\n' +
            JSON.stringify(canonical(JSON.parse(JSON.stringify(payload))));
        if (this.attempt && this.attempt.signature !== signature)
            throw new Error(
                'The previous request has an uncertain result. Retry its original contents or review saved records before reloading and starting another transaction.',
            );
        this.attempt ??= { key: createRequestKey(), signature };
        return this.attempt.key;
    }
    rejected(status: number): void {
        // A validated request-key conflict is deliberately retained. Auth/session,
        // server, timeout and network failures cannot prove the earlier write failed.
        if ([400, 422].includes(status)) this.completed();
    }
    completed(): void {
        this.attempt = null;
    }
}
