import type { FC } from 'react';
import { Link as RouterLink } from 'react-router';
import { Box, Button, Container, Typography } from '@mui/material';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import { useTranslation } from 'react-i18next';
import ProductCatalog from '../components/catalog/ProductCatalog';
import { memoSectionSx } from '../components/memos/memoSectionSx';

/**
 * The user's own products (CUSTOM), which only they can pick for their shopping lists: added,
 * changed and deleted here, or added from a list's item picker.
 */
const MyProductsPage: FC = () => {
  const { t } = useTranslation();
  return (
    <Container maxWidth='md' sx={{ py: 4 }}>
      <Button
        component={RouterLink}
        to='/shopping-lists'
        startIcon={<ArrowBackIcon />}
        sx={{ mb: 2 }}
      >
        {t('shoppingList.backToLists')}
      </Button>
      <Box sx={memoSectionSx}>
        <Typography variant='h5' component='h1' gutterBottom>
          {t('myProducts.title')}
        </Typography>
        <ProductCatalog source='CUSTOM' />
      </Box>
    </Container>
  );
};

export default MyProductsPage;
