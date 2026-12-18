import type { FC } from 'react';
import { Link as RouterLink } from 'react-router';
import { Card, CardContent, Chip, Link, Stack, Typography } from '@mui/material';
import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutlineOutlined';
import { useTranslation } from 'react-i18next';
import MemoTags from '../memos/MemoTags';
import SharedMeta from '../shared/SharedMeta';
import { useCurrency } from '../../hooks/useSystemSettings';
import { formatPrice } from '../../utils/format';
import { listPath } from '../../utils/paths';
import type { ShoppingListEntry } from '../../api/types';

type Props = {
  entry: ShoppingListEntry;
  /** The signed-in user's uuid, to tell whether they wrote the list. */
  currentUserUuid: string | undefined;
};

/**
 * One shopping list in the lists: its title, which opens it, who wrote it, how many of its
 * items are checked (Completed once all are), what its priced items cost, and its tags.
 */
const ShoppingListCard: FC<Props> = ({ entry: { list, role }, currentUserUuid }) => {
  const { t } = useTranslation();
  const titleId = `list-title-${list.uuid}`;
  const currency = useCurrency();

  return (
    <Card component='article' aria-labelledby={titleId} variant='outlined'>
      <CardContent>
        <Stack
          direction='row'
          sx={{ alignItems: 'baseline', justifyContent: 'space-between', gap: 1, mb: 0.5 }}
        >
          <Typography id={titleId} variant='h6' component='h2' sx={{ wordBreak: 'break-word' }}>
            <Link component={RouterLink} to={listPath(list.uuid)} color='inherit' underline='hover'>
              {list.title}
            </Link>
          </Typography>
          <Stack direction='row' sx={{ gap: 1, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
            {list.totalMinor !== null && (
              <Chip
                label={t('items.total', { total: formatPrice(list.totalMinor, currency) })}
                size='small'
                variant='outlined'
              />
            )}
            {list.completed ? (
              <Chip
                icon={<CheckCircleOutlineIcon />}
                label={t('shoppingLists.completed')}
                size='small'
                color='success'
              />
            ) : (
              list.itemCount > 0 && (
                <Chip
                  label={t('shoppingLists.progress', {
                    checked: list.checkedCount,
                    total: list.itemCount,
                  })}
                  size='small'
                />
              )
            )}
          </Stack>
        </Stack>
        <SharedMeta item={list} role={role} currentUserUuid={currentUserUuid} />
        <MemoTags tags={list.tags} />
      </CardContent>
    </Card>
  );
};

export default ShoppingListCard;
