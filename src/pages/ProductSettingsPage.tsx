import type { FC } from 'react';
import ProductCatalog from '../components/catalog/ProductCatalog';

/** The Settings page's Products tab: the SYSTEM products everyone can pick for a shopping list. */
const ProductSettingsPage: FC = () => <ProductCatalog source='SYSTEM' />;

export default ProductSettingsPage;
