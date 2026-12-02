import { Package } from 'lucide-react';
import { useState } from 'react';
import { cn } from '@/lib/utils';

const demoSkus = new Set(Array.from({length:10},(_,i)=>'SKU-'+String(i+1).padStart(3,'0')));
export default function ProductPhoto({sku,name,className,photo}:{sku:string;name:string;className?:string;photo?:string|null}) {
    const [failed,setFailed]=useState<string|null>(null);
    const src=photo!==undefined?photo:demoSkus.has(sku)?'/images/demo-products/'+sku+'.webp':null;
    return <span className={cn('relative grid shrink-0 place-items-center overflow-hidden rounded-md bg-muted text-primary',className)}>
        {src&&failed!==src?<img src={src} alt={name} loading="lazy" decoding="async" width={384} height={384} onError={()=>setFailed(src)} className="absolute inset-0 h-full w-full object-contain"/>:<Package size={22} strokeWidth={1.5} aria-hidden="true"/>}
    </span>;
}
