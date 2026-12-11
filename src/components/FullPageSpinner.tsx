import type { FC } from 'react';
import { Box, CircularProgress } from '@mui/material';
import { useTranslation } from 'react-i18next';

const FullPageSpinner: FC = () => {
  const { t } = useTranslation();
  return (
    <Box
      sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '60vh' }}
    >
      <CircularProgress aria-label={t('common.loading')} />
    </Box>
  );
};

export default FullPageSpinner;
