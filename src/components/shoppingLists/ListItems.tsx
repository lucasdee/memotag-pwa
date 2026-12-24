import { useEffect, useId, useState, type FC, type ReactNode } from 'react';
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  rectIntersection,
  useDroppable,
  useSensor,
  useSensors,
  type Announcements,
  type DragEndEvent,
  type UniqueIdentifier,
} from '@dnd-kit/core';
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  List,
  Stack,
  Typography,
} from '@mui/material';
import TuneIcon from '@mui/icons-material/Tune';
import { useTranslation } from 'react-i18next';
import ItemDialog from './ItemDialog';
import ItemPicker from './ItemPicker';
import ItemRow from './ItemRow';
import CategoryLabel from '../catalog/CategoryLabel';
import CurrencyPicker from '../CurrencyPicker';
import RetryButton from '../RetryButton';
import DownloadButton from '../shared/DownloadButton';
import SwitchSetting from '../SwitchSetting';
import { useAuth } from '../../auth/useAuth';
import { errorMessage } from '../../api/errors';
import { useCategoriesQuery } from '../../hooks/useCatalog';
import {
  useCheckItem,
  useDeleteItem,
  useListItemsQuery,
  usePendingChanges,
  useSetListCurrency,
  useUpdateItem,
} from '../../hooks/useShoppingLists';
import { GROUP_BY_CATEGORY_KEY, useStoredFlag } from '../../hooks/useStoredFlag';
import { formatPrice } from '../../utils/format';
import { itemLabel, listSummary } from '../../utils/items';
import { itemsMarkdown } from '../../utils/markdownFile';
import { listPermissions } from '../../utils/permissions';
import type { CategoryIcon, ShoppingListEntry, ShoppingListItem } from '../../api/types';

/** The group of the items without a category, as a drop target. */
const NO_CATEGORY = 'none';

type Group = { key: string; name: string; icon: CategoryIcon | null; items: ShoppingListItem[] };

/**
 * A shopping list's items, refetched every 15 s while open. Everyone it is shared with checks
 * them off; its author, MODs and ADMINs also add, edit, delete and move them. Grouped by category
 * (in the categories' order, those without one last) unless switched off on this device, and
 * checked items sink to the bottom of their group. Shows how many are checked, what the priced
 * ones cost together (and, once some are checked, what is in the cart and what is left), and how
 * many have no price. Download saves the list as a markdown file, its items as shown.
 */
const ListItems: FC<{ entry: ShoppingListEntry }> = ({ entry }) => {
  const { list } = entry;
  const { t } = useTranslation();
  const { user } = useAuth();
  const titleId = useId();
  const { canEdit } = listPermissions(entry, user?.uuid);
  const { data, isPending, isError, error, refetch, isRefetching } = useListItemsQuery(list.uuid);
  const categories = useCategoriesQuery();
  const setCurrency = useSetListCurrency();
  // The currency picked shows while it is saved. It is kept here rather than read from the
  // pending mutation: a refusal that comes at once never renders as pending, so the picker's
  // value wouldn't change back, and it would go on showing the refused currency.
  const [pickedCurrency, setPickedCurrency] = useState<string>();
  const currency = pickedCurrency ?? list.currency;
  const [groupByCategory, setGroupByCategory] = useStoredFlag(GROUP_BY_CATEGORY_KEY, true);
  const [optionsOpen, setOptionsOpen] = useState(false);
  const pending = usePendingChanges(list.uuid);
  const check = useCheckItem(list.uuid);
  const update = useUpdateItem(list.uuid);
  const remove = useDeleteItem();
  const [editing, setEditing] = useState<ShoppingListItem | null>(null);
  const [failure, setFailure] = useState<string>();
  const sensors = useSensors(useSensor(PointerSensor), useSensor(KeyboardSensor));

  // What the items show: what was loaded, with the changes still being saved.
  const items = (data ?? []).map((item) => ({ ...item, ...pending.get(item.uuid) }));
  const known = categories.data ?? [];
  const grouped = groupByCategory && categories.isSuccess;
  const isKnown = (uuid: string | null) => known.some((category) => category.uuid === uuid);
  const groupOf = ({ categoryUuid }: ShoppingListItem) =>
    categoryUuid && isKnown(categoryUuid) ? categoryUuid : NO_CATEGORY;
  // A category made after the categories loaded: its items are grouped with none until the
  // categories are refetched.
  const unknownCategory =
    categories.isSuccess &&
    items.some(({ categoryUuid }) => categoryUuid !== null && !isKnown(categoryUuid));
  const refetchCategories = categories.refetch;
  useEffect(() => {
    if (unknownCategory) void refetchCategories();
  }, [unknownCategory, refetchCategories]);

  // Checked items last, each part in the order they were added.
  const ordered = [...items].sort((a, b) => Number(a.checked) - Number(b.checked));
  const groups = (
    grouped
      ? [...known, { uuid: NO_CATEGORY, name: t('catalog.noCategory'), icon: null }].map(
          ({ uuid, name, icon }): Group => ({
            key: uuid,
            name,
            icon,
            items: ordered.filter((item) => groupOf(item) === uuid),
          }),
        )
      : [{ key: NO_CATEGORY, name: t('items.title'), icon: null, items: ordered }]
  ).filter((group) => group.items.length > 0);

  const checkedCount = items.filter((item) => item.checked).length;
  const { totalMinor, inCartMinor, unpriced } = listSummary(items);
  const priced = totalMinor !== null;
  const price = (minor: number) => formatPrice(minor, currency);
  // What the list costs, split once shopping has started, and how many items that leaves out.
  const summary = [
    t('shoppingLists.progress', { checked: checkedCount, total: items.length }),
    totalMinor !== null &&
      (checkedCount > 0
        ? t('items.totalSplit', {
            total: price(totalMinor),
            inCart: price(inCartMinor),
            left: price(totalMinor - inCartMinor),
          })
        : t('items.total', { total: price(totalMinor) })),
    totalMinor !== null && unpriced > 0 && t('items.unpriced', { count: unpriced }),
  ].filter(Boolean);

  const currencyFailure =
    setCurrency.isError && t('currency.changeFailed', { error: errorMessage(setCurrency.error) });
  const closeOptions = () => {
    setOptionsOpen(false);
    // Only after a failure: resetting a change still being saved would drop its onSettled.
    if (setCurrency.isError) setCurrency.reset();
  };

  const failedTo = (item: ShoppingListItem) => (cause: unknown) =>
    setFailure(t('items.changeFailed', { name: itemLabel(item), error: errorMessage(cause) }));

  const move = (item: ShoppingListItem, categoryUuid: string | null) =>
    update.mutate({ item, changes: { categoryUuid } }, { onError: failedTo(item) });

  const itemOf = (id: UniqueIdentifier) => items.find((item) => item.uuid === id);
  const groupName = (id: UniqueIdentifier) => groups.find((group) => group.key === id)?.name ?? '';

  const dropped = ({ active, over }: DragEndEvent) => {
    const item = itemOf(active.id);
    if (item && over && over.id !== groupOf(item)) {
      move(item, over.id === NO_CATEGORY ? null : String(over.id));
    }
  };

  // dnd-kit's own announcements are in English; these follow the app's language.
  const name = (id: UniqueIdentifier) => {
    const item = itemOf(id);
    return item ? itemLabel(item) : '';
  };
  const announcements: Announcements = {
    onDragStart: ({ active }) => t('items.picked', { name: name(active.id) }),
    onDragOver: ({ active, over }) =>
      over ? t('items.over', { name: name(active.id), category: groupName(over.id) }) : undefined,
    onDragEnd: ({ active, over }) => {
      const item = itemOf(active.id);
      return item && over && over.id !== groupOf(item)
        ? t('items.dropped', { name: itemLabel(item), category: groupName(over.id) })
        : t('items.notMoved', { name: name(active.id) });
    },
    onDragCancel: ({ active }) => t('items.notMoved', { name: name(active.id) }),
  };

  return (
    <Box component='section' aria-labelledby={titleId}>
      <Stack
        direction='row'
        sx={{
          alignItems: 'baseline',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: 1,
          mb: 1.5,
        }}
      >
        <Stack direction='row' sx={{ alignItems: 'center', gap: 0.5 }}>
          <Typography id={titleId} variant='h6' component='h2'>
            {t('items.title')}
          </Typography>
          <IconButton
            size='small'
            aria-label={t('items.options')}
            aria-haspopup='dialog'
            onClick={() => setOptionsOpen(true)}
          >
            <TuneIcon fontSize='small' />
          </IconButton>
          <DownloadButton
            size='small'
            disabled={!data}
            title={list.title}
            tags={list.tags}
            body={() =>
              [list.description, itemsMarkdown(groups, currency)].filter(Boolean).join('\n\n')
            }
          />
        </Stack>
        {items.length > 0 && (
          <Typography variant='body2' color='text.secondary'>
            {summary.join(' · ')}
          </Typography>
        )}
      </Stack>

      <Dialog open={optionsOpen} onClose={closeOptions} fullWidth maxWidth='xs'>
        <DialogTitle>{t('items.options')}</DialogTitle>
        <DialogContent>
          <Stack spacing={3} sx={{ pt: 1 }}>
            <SwitchSetting
              label={t('items.groupByCategory')}
              help={t('items.groupByCategoryHelp')}
              checked={groupByCategory}
              onChange={setGroupByCategory}
            />
            {currencyFailure && <Alert severity='error'>{currencyFailure}</Alert>}
            {canEdit && (
              <CurrencyPicker
                value={currency}
                onChange={(picked) => {
                  setPickedCurrency(picked);
                  setCurrency.mutate(
                    { listUuid: list.uuid, currency: picked },
                    // Saved, the list has it (useSetListCurrency); refused, it goes back.
                    { onSettled: () => setPickedCurrency(undefined) },
                  );
                }}
                // Prices are kept in the currency's minor unit: another currency would change them.
                disabled={priced || pickedCurrency !== undefined}
                helperText={t(priced ? 'currency.lockedHelp' : 'currency.listHelp')}
              />
            )}
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={closeOptions}>{t('common.close')}</Button>
        </DialogActions>
      </Dialog>

      {canEdit && <ItemPicker listUuid={list.uuid} items={items} categories={known} />}

      {failure && (
        <Alert severity='error' onClose={() => setFailure(undefined)} sx={{ mt: 2 }}>
          {failure}
        </Alert>
      )}
      {/* A currency change that failed after List options was closed. */}
      {currencyFailure && !optionsOpen && (
        <Alert severity='error' onClose={() => setCurrency.reset()} sx={{ mt: 2 }}>
          {currencyFailure}
        </Alert>
      )}

      {isPending && (
        <Box sx={{ display: 'flex', justifyContent: 'center', py: 2 }}>
          <CircularProgress size={28} aria-label={t('items.loading')} />
        </Box>
      )}

      {isError && !data && (
        <Alert
          severity='error'
          action={<RetryButton onRetry={refetch} retrying={isRefetching} />}
          sx={{ mt: 2 }}
        >
          {t('items.loadFailed', { error: errorMessage(error) })}
        </Alert>
      )}

      {data && items.length === 0 && (
        <Typography color='text.secondary' sx={{ mt: 2 }}>
          {t('items.empty')}
        </Typography>
      )}

      <DndContext
        sensors={sensors}
        collisionDetection={rectIntersection}
        onDragEnd={dropped}
        accessibility={{
          announcements,
          screenReaderInstructions: { draggable: t('items.dragInstructions') },
        }}
      >
        {groups.map((group) => (
          <ItemGroup key={group.key} group={group} heading={grouped}>
            {group.items.map((item) => (
              <ItemRow
                key={item.uuid}
                item={item}
                currency={currency}
                categories={known}
                currentUserUuid={user?.uuid}
                canEdit={canEdit}
                draggable={canEdit && grouped}
                onCheck={(checked) =>
                  check.mutate({ item, changes: { checked } }, { onError: failedTo(item) })
                }
                onEdit={() => setEditing(item)}
                onMove={(categoryUuid) => move(item, categoryUuid)}
                onDelete={() =>
                  remove.mutate(
                    { listUuid: list.uuid, itemUuid: item.uuid },
                    { onError: failedTo(item) },
                  )
                }
              />
            ))}
          </ItemGroup>
        ))}
      </DndContext>

      <ItemDialog
        listUuid={list.uuid}
        item={editing}
        currency={currency}
        categories={known}
        onClose={() => setEditing(null)}
      />
    </Box>
  );
};

/**
 * A category's items, under its name, which items of other categories can be dropped on; or,
 * ungrouped, all of them.
 */
const ItemGroup: FC<{ group: Group; heading: boolean; children: ReactNode }> = ({
  group,
  heading,
  children,
}) => {
  const headingId = useId();
  const { setNodeRef, isOver } = useDroppable({ id: group.key, disabled: !heading });
  return (
    <Box
      ref={setNodeRef}
      sx={{
        mt: 1,
        borderRadius: 1,
        bgcolor: isOver ? 'action.hover' : undefined,
        transition: 'background-color 150ms',
      }}
    >
      {heading && (
        <Typography
          id={headingId}
          variant='subtitle2'
          component='h3'
          color='text.secondary'
          sx={{ pt: 1 }}
        >
          <CategoryLabel name={group.name} icon={group.icon} />
        </Typography>
      )}
      <List
        dense
        disablePadding
        {...(heading ? { 'aria-labelledby': headingId } : { 'aria-label': group.name })}
      >
        {children}
      </List>
    </Box>
  );
};

export default ListItems;
