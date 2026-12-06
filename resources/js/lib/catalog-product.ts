export type Product = {
    sku: string;
    name: string;
    category: string;
    price: number;
    stock: number;
    warehouse: string;
    barcode?: string;
    description?: string;
    brand?: string;
    unit?: string;
    active?: boolean;
    cost?: number;
    wholesalePrice?: number;
    wholesaleMinimum?: number;
    reorderLevel?: number;
    pricingHistory?: {
        at: string;
        reason: string;
        previousRetail: number;
        retail: number;
        previousWholesale?: number;
        wholesale?: number;
        previousMinimum?: number;
        minimum?: number;
    }[];
    supplier?: string;
    batchTracking?: boolean;
    expirationTracking?: boolean;
    photo?: string | null;
};
export const stockStatus = (p: Product) =>
    p.stock === 0
        ? 'Out of stock'
        : p.stock <= (p.reorderLevel ?? 10)
          ? 'Low stock'
          : 'In stock';
