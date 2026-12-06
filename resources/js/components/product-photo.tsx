import { Package } from 'lucide-react';
import { useState } from 'react';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';

export default function ProductPhoto({
    name,
    className,
    photo,
}: {
    sku: string;
    name: string;
    className?: string;
    photo?: string | null;
}) {
    const [failed, setFailed] = useState<string | null>(null);
    const [loaded, setLoaded] = useState<string | null>(null);
    const src = photo ?? null;
    return (
        <span
            className={cn(
                'relative grid shrink-0 place-items-center overflow-hidden rounded-md bg-muted text-primary',
                className,
            )}
        >
            {src && failed !== src ? (
                <>
                    {loaded !== src && (
                        <Skeleton
                            aria-hidden="true"
                            className="absolute inset-0 rounded-none"
                        />
                    )}
                    <img
                        src={src}
                        alt={name}
                        loading="lazy"
                        decoding="async"
                        width={384}
                        height={384}
                        onLoad={() => setLoaded(src)}
                        onError={() => setFailed(src)}
                        className={cn(
                            'absolute inset-0 h-full w-full object-contain',
                            loaded !== src && 'opacity-0',
                        )}
                    />
                </>
            ) : (
                <Package size={22} strokeWidth={1.5} aria-hidden="true" />
            )}
        </span>
    );
}
