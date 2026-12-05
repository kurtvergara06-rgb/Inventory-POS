import { readDemo, writeDemo } from './connected-demo';
import { balances, stockEntries } from './inventory-demo';
import type { Product } from '@/lib/catalog-product';
export const demoCatalog: Product[] = [
    {sku:'SKU-001',name:'Premium Arabica Coffee',category:'Beverages',price:285,stock:84,warehouse:'Main warehouse'},
    {sku:'SKU-002',name:'Whole Milk 1L',category:'Beverages',price:95,stock:36,warehouse:'Main warehouse'},
    {sku:'SKU-003',name:'Classic Oat Biscuits',category:'Snacks',price:65,stock:120,warehouse:'Main warehouse'},
    {sku:'SKU-004',name:'Dark Chocolate 80g',category:'Snacks',price:125,stock:8,warehouse:'Retail stockroom'},
    {sku:'SKU-005',name:'Liquid Hand Soap 500ml',category:'Household',price:149,stock:42,warehouse:'Retail stockroom'},
    {sku:'SKU-006',name:'Paper Towels 2-pack',category:'Household',price:110,stock:0,warehouse:'Main warehouse'},
    {sku:'SKU-007',name:'Mineral Water 500ml',category:'Beverages',price:25,stock:156,warehouse:'Main warehouse'},
    {sku:'SKU-008',name:'Roasted Cashews 100g',category:'Snacks',price:155,stock:6,warehouse:'Retail stockroom'},
    {sku:'SKU-009',name:'Dishwashing Liquid 750ml',category:'Household',price:89,stock:25,warehouse:'Main warehouse'},
    {sku:'SKU-010',name:'Green Tea 20 bags',category:'Beverages',price:135,stock:48,warehouse:'Retail stockroom'},
];

const catalogKey='commerce-product-catalog-demo-v1';
export function loadBaseCatalog():Product[]{const raw=readDemo(catalogKey);if(raw===null)return demoCatalog;const rows:unknown=JSON.parse(raw);if(!Array.isArray(rows))throw new Error('Invalid product catalog.');return rows as Product[];}
export function loadCatalog():Product[]{return loadBaseCatalog().map(p=>({...p,stock:balances(p).reduce((n,b)=>n+b.stock,0)}));}
export function loadCheckoutCatalog(warehouses: ReadonlySet<string>): Product[] {
    const entries = stockEntries();
    return loadBaseCatalog().filter(sellable).flatMap(product => {
        const stock = balances(product, entries).reduce(
            (total, balance) => warehouses.has(balance.warehouse) ? total + Math.max(0, balance.stock) : total,
            0,
        );
        return stock > 0 ? [{ ...product, stock }] : [];
    });
}
export function loadWarehouseCatalog():Product[]{return loadBaseCatalog().flatMap(p=>balances(p).map(b=>({...p,...b})));}
export function saveCatalog(records:Product[]){const base=loadBaseCatalog();writeDemo({[catalogKey]:JSON.stringify(records.map(p=>{const old=base.find(b=>b.sku===p.sku);return {...p,stock:old?.stock??0,warehouse:old?.warehouse??p.warehouse};}))});}
export const sellable=(p:Product)=>p.active!==false&&Number.isFinite(p.price)&&p.price>0;
