import CommerceCatalog from '@/components/commerce-catalog';
export default function Inventory() {
    return <CommerceCatalog inventory />;
}
Inventory.layout = {
    breadcrumbs: [{ title: 'Stock Management', href: '/inventory' }],
};
