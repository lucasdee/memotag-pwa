import type { FC } from 'react';
import { Chip, Stack } from '@mui/material';
import { useTranslation } from 'react-i18next';

/** A memo's tags as a list of chips; nothing when it has none. */
const MemoTags: FC<{ tags: string[] }> = ({ tags }) => {
  const { t } = useTranslation();
  return (
    tags.length > 0 && (
      <Stack
        component='ul'
        aria-label={t('common.tags')}
        direction='row'
        sx={{ flexWrap: 'wrap', gap: 1, mt: 2, p: 0, listStyle: 'none' }}
      >
        {tags.map((tag) => (
          <li key={tag}>
            <Chip label={tag} size='small' variant='outlined' />
          </li>
        ))}
      </Stack>
    )
  );
};

export default MemoTags;
