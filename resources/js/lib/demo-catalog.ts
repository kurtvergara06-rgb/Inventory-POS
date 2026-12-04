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
export function loadCatalog():Product[]{try{const raw=sessionStorage.getItem(catalogKey);if(raw){const rows:unknown=JSON.parse(raw);if(Array.isArray(rows))return rows as Product[];}}catch{/* fixed sample fallback */}return demoCatalog;}
export function saveCatalog(records:Product[]){sessionStorage.setItem(catalogKey,JSON.stringify(records));}
export const sellable=(p:Product)=>p.active!==false&&Number.isFinite(p.price)&&p.price>0;
