import { Boxes } from 'lucide-react';

export default function AppLogo() {
    return (
        <>
            <div className="flex aspect-square size-8 items-center justify-center rounded-md bg-emerald-700 text-white">
                <Boxes className="size-5" />
            </div>
            <div className="ml-1 grid flex-1 text-left text-sm">
                <span className="mb-0.5 truncate leading-tight font-semibold">
                    Precision Commerce
                </span>
                <span className="truncate text-[10px] text-muted-foreground">
                    Business workspace
                </span>
            </div>
        </>
    );
}
