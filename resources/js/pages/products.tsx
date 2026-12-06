import CommerceCatalog from '@/components/commerce-catalog';
export default function Products() {
    return <CommerceCatalog />;
}
Products.layout = { breadcrumbs: [{ title: 'Products', href: '/products' }] };
