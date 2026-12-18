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
  CircularProgress,
  FormControlLabel,
  List,
  Stack,
  Switch,
  Typography,
} from '@mui/material';
import { useTranslation } from 'react-i18next';
import ItemDialog from './ItemDialog';
import ItemPicker from './ItemPicker';
import ItemRow from './ItemRow';
import RetryButton from '../RetryButton';
import { useAuth } from '../../auth/useAuth';
import { errorMessage } from '../../api/errors';
import { useCategoriesQuery } from '../../hooks/useCatalog';
import {
  useCheckItem,
  useDeleteItem,
  useListItemsQuery,
  usePendingChanges,
  useUpdateItem,
} from '../../hooks/useShoppingLists';
import { GROUP_BY_CATEGORY_KEY, useStoredFlag } from '../../hooks/useStoredFlag';
import { useSystemSettingsQuery } from '../../hooks/useSystemSettings';
import { formatPrice } from '../../utils/format';
import { listPermissions } from '../../utils/permissions';
import type { ShoppingListEntry, ShoppingListItem } from '../../api/types';

/** The group of the items without a category, as a drop target. */
const NO_CATEGORY = 'none';

/** The API's default currency, for the moment before the settings have loaded. */
const DEFAULT_CURRENCY = 'PLN';

type Group = { key: string; name: string; items: ShoppingListItem[] };

/**
 * A shopping list's items, refetched every 15 s while open. Everyone it is shared with checks
 * them off; its author, MODs and ADMINs also add, edit, delete and move them. Grouped by category
 * (in the categories' order, those without one last) unless switched off on this device, and
 * checked items sink to the bottom of their group. Shows how many are checked and what the priced
 * ones cost together.
 */
const ListItems: FC<{ entry: ShoppingListEntry }> = ({ entry }) => {
  const { list } = entry;
  const { t } = useTranslation();
  const { user } = useAuth();
  const titleId = useId();
  const { canEdit } = listPermissions(entry, user?.uuid);
  const { data, isPending, isError, error, refetch, isRefetching } = useListItemsQuery(list.uuid);
  const categories = useCategoriesQuery();
  const currency = useSystemSettingsQuery().data?.currency ?? DEFAULT_CURRENCY;
  const [groupByCategory, setGroupByCategory] = useStoredFlag(GROUP_BY_CATEGORY_KEY, true);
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
  const groups: Group[] = grouped
    ? [...known, { uuid: NO_CATEGORY, name: t('catalog.noCategory') }]
        .map(({ uuid, name }) => ({
          key: uuid,
          name,
          items: ordered.filter((item) => groupOf(item) === uuid),
        }))
        .filter((group) => group.items.length > 0)
    : [{ key: NO_CATEGORY, name: t('items.title'), items: ordered }];

  const checkedCount = items.filter((item) => item.checked).length;
  const priced = items.filter((item) => item.priceMinor !== null);
  const total = priced.reduce((sum, item) => sum + (item.priceMinor ?? 0), 0);

  const failedTo = (item: ShoppingListItem) => (cause: unknown) =>
    setFailure(t('items.changeFailed', { name: item.name, error: errorMessage(cause) }));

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
  const name = (id: UniqueIdentifier) => itemOf(id)?.name ?? '';
  const announcements: Announcements = {
    onDragStart: ({ active }) => t('items.picked', { name: name(active.id) }),
    onDragOver: ({ active, over }) =>
      over ? t('items.over', { name: name(active.id), category: groupName(over.id) }) : undefined,
    onDragEnd: ({ active, over }) => {
      const item = itemOf(active.id);
      return item && over && over.id !== groupOf(item)
        ? t('items.dropped', { name: item.name, category: groupName(over.id) })
        : t('items.notMoved', { name: name(active.id) });
    },
    onDragCancel: ({ active }) => t('items.notMoved', { name: name(active.id) }),
  };

  return (
    <Box component='section' aria-labelledby={titleId}>
      <Stack
        direction='row'
        sx={{ alignItems: 'baseline', justifyContent: 'space-between', flexWrap: 'wrap', gap: 1 }}
      >
        <Typography id={titleId} variant='h6' component='h2'>
          {t('items.title')}
        </Typography>
        {items.length > 0 && (
          <Typography variant='body2' color='text.secondary'>
            {t('shoppingLists.progress', { checked: checkedCount, total: items.length })}
            {priced.length > 0 && ` · ${t('items.total', { total: formatPrice(total, currency) })}`}
          </Typography>
        )}
      </Stack>
      <FormControlLabel
        control={
          <Switch
            checked={groupByCategory}
            onChange={(event) => setGroupByCategory(event.target.checked)}
          />
        }
        label={t('items.groupByCategory')}
        sx={{ mb: 1 }}
      />

      {canEdit && <ItemPicker listUuid={list.uuid} items={items} categories={known} />}

      {failure && (
        <Alert severity='error' onClose={() => setFailure(undefined)} sx={{ mt: 2 }}>
          {failure}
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
        {groups
          // Ungrouped, an empty list has no group to show.
          .filter((group) => group.items.length > 0)
          .map((group) => (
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
          {group.name}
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
