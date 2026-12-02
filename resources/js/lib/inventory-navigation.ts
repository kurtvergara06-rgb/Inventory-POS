export const inventorySections = [
    { title:'Products', href:'/products', tabs:[{label:'All Products',href:'/products'},{label:'Categories',href:'/categories'},{label:'Units',href:'/products/units'},{label:'Brands',href:'/products/brands'}]},
    { title:'Stock Management', href:'/inventory', tabs:[{label:'Stock Overview',href:'/inventory'},{label:'Stock Count',href:'/stock-count'},{label:'Batches',href:'/batches'},{label:'Expiration',href:'/inventory/expiration'}]},
    { title:'Stock Movements', href:'/stock-movements', tabs:[{label:'All Movements',href:'/stock-movements'},{label:'Stock In',href:'/stock-movements/in'},{label:'Stock Out',href:'/stock-movements/out'},{label:'Transfers',href:'/stock-movements/transfers'},{label:'Adjustments',href:'/stock-movements/adjustments'}]},
    { title:'Warehouses', href:'/warehouses', tabs:[{label:'Locations',href:'/warehouses'},{label:'Stock per Location',href:'/warehouses/stock'}]},
];

export function inventorySection(path:string) {
    return inventorySections.find(section=>section.tabs.some(tab=>tab.href===path));
}
