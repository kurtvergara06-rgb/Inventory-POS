// One storage write commits a demo document and its stock effects together.
const key = 'commerce-workspace-session-v2';
type State = Record<string, string>;
function read(): State {
    const raw = window.sessionStorage.getItem(key);
    if (raw === null) return {};
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed))
        throw new Error('Invalid browser workspace storage.');
    return parsed as State;
}
export function readDemo(keyName: string): string | null {
    if (typeof window === 'undefined') return null;
    return read()[keyName] ?? null;
}
export function writeDemo(entries: Record<string, string>) {
    window.sessionStorage.setItem(
        key,
        JSON.stringify({ ...read(), ...entries }),
    );
}
