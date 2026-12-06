import { Fragment } from 'react';
import { Link } from '@inertiajs/react';
import type { LucideIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
    Tooltip,
    TooltipContent,
    TooltipTrigger,
} from '@/components/ui/tooltip';

type Action = {
    label: string;
    icon: LucideIcon;
    description?: string;
    destructive?: boolean;
    disabled?: boolean;
} & ({ onClick: () => void; href?: never } | { href: string; onClick?: never });
export default function TableRowActions({ actions }: { actions: Action[] }) {
    if (!actions.length) return null;
    const single = actions.length === 1;
    return (
        <div
            role="group"
            aria-label="Record actions"
            className="inline-flex items-center gap-1 whitespace-nowrap"
        >
            {actions.map(
                ({
                    label,
                    icon: Icon,
                    description,
                    destructive,
                    disabled,
                    href,
                    onClick,
                }) => {
                    const name = description ?? label;
                    const style = destructive
                        ? 'text-destructive-foreground hover:text-destructive-foreground'
                        : 'text-muted-foreground hover:text-foreground';
                    const content = (
                        <>
                            <Icon size={15} aria-hidden="true" />
                            {single && <span>{label}</span>}
                        </>
                    );
                    const button =
                        href && !disabled ? (
                            <Button
                                asChild
                                size={single ? 'sm' : 'icon'}
                                variant={single ? 'outline' : 'ghost'}
                                className={style}
                            >
                                <Link
                                    href={href}
                                    title={single ? name : undefined}
                                    aria-label={name}
                                >
                                    {content}
                                </Link>
                            </Button>
                        ) : (
                            <Button
                                type="button"
                                size={single ? 'sm' : 'icon'}
                                variant={single ? 'outline' : 'ghost'}
                                className={style}
                                title={single ? name : undefined}
                                aria-label={name}
                                disabled={disabled}
                                onClick={onClick}
                            >
                                {content}
                            </Button>
                        );
                    return single ? (
                        <Fragment key={label}>{button}</Fragment>
                    ) : (
                        <Tooltip key={label}>
                            <TooltipTrigger asChild>
                                {disabled ? (
                                    <span
                                        className="inline-flex"
                                        tabIndex={0}
                                        aria-label={name}
                                    >
                                        {button}
                                    </span>
                                ) : (
                                    button
                                )}
                            </TooltipTrigger>
                            <TooltipContent side="top">{name}</TooltipContent>
                        </Tooltip>
                    );
                },
            )}
        </div>
    );
}
