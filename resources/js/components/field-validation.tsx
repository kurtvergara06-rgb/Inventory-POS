import { useId, useRef, useState } from 'react';
import type { FormEvent, InvalidEvent } from 'react';

type Errors = Record<string, string>;
type Control = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;
export function FieldError({ id, message }: { id: string; message?: string }) {
    return message ? (
        <span
            id={id}
            className="block text-xs font-normal text-destructive"
            role="alert"
        >
            {message}
        </span>
    ) : null;
}
export function useFieldValidation() {
    const [errors, setErrors] = useState<Errors>({});
    const id = useId(),
        root = useRef<HTMLDivElement>(null);
    const fieldId = (name: string) => id + '-' + name;
    function fail(next: Errors) {
        setErrors(next);
        const first = Object.keys(next)[0];
        if (first) {
            const el = document.getElementById(fieldId(first));
            el?.focus();
            el?.scrollIntoView({ block: 'nearest' });
        }
    }
    function clear(name: string) {
        setErrors((old) => {
            if (!old[name]) return old;
            const next = { ...old };
            delete next[name];
            return next;
        });
    }
    function props(name: string) {
        return {
            id: fieldId(name),
            'aria-invalid': !!errors[name],
            'aria-describedby': errors[name]
                ? fieldId(name) + '-error'
                : undefined,
            'data-validation-field': name,
            onInput: () => clear(name),
            onInvalid: (e: InvalidEvent<Control>) => invalid(e),
        };
    }
    function error(name: string) {
        return (
            <FieldError id={fieldId(name) + '-error'} message={errors[name]} />
        );
    }
    function native(e: FormEvent<HTMLFormElement>) {
        const next: Errors = {};
        for (const node of Array.from(e.currentTarget.elements)) {
            if (
                !(
                    node instanceof HTMLInputElement ||
                    node instanceof HTMLSelectElement ||
                    node instanceof HTMLTextAreaElement
                ) ||
                !node.willValidate ||
                node.validity.valid
            )
                continue;
            const name = node.dataset.validationField;
            if (!name) continue;
            next[name] = node.validity.valueMissing
                ? node instanceof HTMLSelectElement
                    ? 'Please select an option.'
                    : 'Please fill out this field.'
                : node.validationMessage;
        }
        if (Object.keys(next).length) {
            e.preventDefault();
            fail(next);
            return false;
        }
        return true;
    }
    function invalid(e: InvalidEvent<Control>) {
        const el = e.currentTarget,
            name = el.dataset.validationField;
        if (name)
            setErrors((old) => ({
                ...old,
                [name]: el.validity.valueMissing
                    ? 'Please fill out this field.'
                    : el.validationMessage,
            }));
    }
    return { errors, root, props, error, fail, clear, native, invalid };
}
