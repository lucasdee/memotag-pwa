import { useState, type FC, type FormEvent } from 'react';
import {
  closestCenter,
  DndContext,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type Announcements,
  type DragEndEvent,
  type UniqueIdentifier,
} from '@dnd-kit/core';
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  List,
  ListItem,
  ListItemText,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import ArrowDownwardIcon from '@mui/icons-material/ArrowDownward';
import ArrowUpwardIcon from '@mui/icons-material/ArrowUpward';
import DeleteIcon from '@mui/icons-material/Delete';
import DragIndicatorIcon from '@mui/icons-material/DragIndicator';
import EditIcon from '@mui/icons-material/Edit';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../auth/useAuth';
import ConfirmDialog, { Confirmation } from '../components/ConfirmDialog';
import CategoryIconSelect from '../components/catalog/CategoryIconSelect';
import CategoryLabel from '../components/catalog/CategoryLabel';
import RetryButton from '../components/RetryButton';
import { errorMessage, fieldErrors } from '../api/errors';
import {
  useCategoriesQuery,
  useCreateCategory,
  useDeleteCategory,
  useUpdateCategory,
  useReorderCategories,
} from '../hooks/useCatalog';
import { canManageCatalog } from '../utils/permissions';
import { validateCatalogName } from '../utils/validation';
import type { CategoryIcon, ShoppingCategory } from '../api/types';

/** The message for a failed save of a name: the API's field message, or its error. */
const nameError = (error: unknown) => fieldErrors(error).name ?? errorMessage(error);

/**
 * The Settings page's Categories tab: the shopping categories, in the order shopping lists show
 * them, each with its icon. Everyone sees them; global MODs and ADMINs add, edit, delete and
 * reorder them.
 */
const CategorySettingsPage: FC = () => {
  const { user } = useAuth();
  const { t } = useTranslation();
  const { data, isPending, isError, error, refetch, isRefetching } = useCategoriesQuery();
  // Only decides what the page offers: the API checks the role again.
  const canManage = canManageCatalog(user?.role);

  if (isPending) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', py: 3 }}>
        <CircularProgress aria-label={t('categorySettings.loading')} />
      </Box>
    );
  }

  if (isError) {
    return (
      <Alert severity='error' action={<RetryButton onRetry={refetch} retrying={isRefetching} />}>
        {t('categorySettings.loadFailed', { error: errorMessage(error) })}
      </Alert>
    );
  }

  return (
    <Stack spacing={3}>
      <Typography variant='body2' color='text.secondary'>
        {t('categorySettings.intro')}
        {!canManage && ` ${t('catalog.modsOnly')}`}
      </Typography>
      {canManage ? (
        <EditableCategories categories={data} />
      ) : data.length === 0 ? (
        <Typography color='text.secondary'>{t('categorySettings.empty')}</Typography>
      ) : (
        <List aria-label={t('categorySettings.list')} dense>
          {data.map(({ uuid, name, icon }) => (
            <ListItem key={uuid}>
              <ListItemText
                primary={<CategoryLabel name={name} icon={icon} />}
                sx={{ wordBreak: 'break-word' }}
              />
            </ListItem>
          ))}
        </List>
      )}
    </Stack>
  );
};

/**
 * The categories for a MOD or ADMIN: each can be dragged by its handle (with a pointer, or with
 * the keyboard: Space, the arrow keys, Space again), moved with its up and down buttons, edited
 * (its name and icon) and deleted. A field below adds one at the end.
 */
const EditableCategories: FC<{ categories: ShoppingCategory[] }> = ({ categories }) => {
  const { t } = useTranslation();
  const reorder = useReorderCategories();
  const [editing, setEditing] = useState<ShoppingCategory | null>(null);
  const [deleting, setDeleting] = useState<ShoppingCategory | null>(null);
  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const indexOf = (id: UniqueIdentifier) => categories.findIndex(({ uuid }) => uuid === id);
  const nameOf = (id: UniqueIdentifier) => categories[indexOf(id)]?.name ?? '';
  const total = categories.length;

  const move = (from: number, to: number) => reorder.mutate(arrayMove(categories, from, to));

  const dropped = ({ active, over }: DragEndEvent) => {
    if (over && active.id !== over.id) move(indexOf(active.id), indexOf(over.id));
  };

  // dnd-kit's own announcements are in English; these follow the app's language.
  const announcements: Announcements = {
    onDragStart: ({ active }) => t('categorySettings.picked', { name: nameOf(active.id) }),
    onDragOver: ({ active, over }) =>
      over
        ? t('categorySettings.over', {
            name: nameOf(active.id),
            position: indexOf(over.id) + 1,
            total,
          })
        : undefined,
    onDragEnd: ({ active, over }) =>
      over
        ? t('categorySettings.dropped', {
            name: nameOf(active.id),
            position: indexOf(over.id) + 1,
            total,
          })
        : undefined,
    onDragCancel: ({ active }) => t('categorySettings.cancelled', { name: nameOf(active.id) }),
  };

  return (
    <Stack spacing={2}>
      {reorder.isError && (
        <Alert severity='error'>
          {t('systemSettings.saveFailed', { error: errorMessage(reorder.error) })}
        </Alert>
      )}
      {total === 0 ? (
        <Typography color='text.secondary'>{t('categorySettings.empty')}</Typography>
      ) : (
        <DndContext
          sensors={sensors}
          collisionDetection={closestCenter}
          onDragEnd={dropped}
          accessibility={{
            announcements,
            screenReaderInstructions: { draggable: t('categorySettings.dragInstructions') },
          }}
        >
          <SortableContext
            items={categories.map(({ uuid }) => uuid)}
            strategy={verticalListSortingStrategy}
          >
            <List aria-label={t('categorySettings.list')} dense>
              {categories.map((category, index) => (
                <SortableCategory
                  key={category.uuid}
                  category={category}
                  onMove={(by) => move(index, index + by)}
                  first={index === 0}
                  last={index === total - 1}
                  moving={reorder.isPending}
                  onEdit={() => setEditing(category)}
                  onDelete={() => setDeleting(category)}
                />
              ))}
            </List>
          </SortableContext>
        </DndContext>
      )}
      <AddCategoryForm />

      <ConfirmDialog open={editing !== null} onClose={() => setEditing(null)}>
        {editing && (
          <EditCategoryForm key={editing.uuid} category={editing} onDone={() => setEditing(null)} />
        )}
      </ConfirmDialog>
      <ConfirmDialog open={deleting !== null} onClose={() => setDeleting(null)}>
        {deleting && (
          <DeleteCategoryConfirm
            key={deleting.uuid}
            category={deleting}
            onDone={() => setDeleting(null)}
          />
        )}
      </ConfirmDialog>
    </Stack>
  );
};

type SortableCategoryProps = {
  category: ShoppingCategory;
  /** Moves the category by `by` places: -1 up, 1 down. */
  onMove: (by: number) => void;
  first: boolean;
  last: boolean;
  /** While an order is being saved, the categories don't move again. */
  moving: boolean;
  onEdit: () => void;
  onDelete: () => void;
};

/** One category: its drag handle, icon and name, and the buttons that move, edit and delete it. */
const SortableCategory: FC<SortableCategoryProps> = ({
  category,
  onMove,
  first,
  last,
  moving,
  onEdit,
  onDelete,
}) => {
  const { t } = useTranslation();
  const { name } = category;
  const {
    attributes,
    listeners,
    setNodeRef,
    setActivatorNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({
    id: category.uuid,
    disabled: moving,
    attributes: { roleDescription: t('categorySettings.roleDescription') },
  });

  return (
    <ListItem
      ref={setNodeRef}
      // Only moved up and down: a sideways drag would slide the row out of the list.
      style={{
        transform: transform ? `translate3d(0, ${transform.y}px, 0)` : undefined,
        transition,
      }}
      disableGutters
      sx={{
        gap: 0.5,
        position: 'relative',
        zIndex: isDragging ? 1 : undefined,
        bgcolor: isDragging ? 'action.selected' : undefined,
      }}
    >
      <IconButton
        ref={setActivatorNodeRef}
        {...attributes}
        {...listeners}
        size='small'
        aria-label={t('categorySettings.drag', { name })}
        // touch-action: none lets a finger drag the handle instead of scrolling the page.
        sx={{ cursor: isDragging ? 'grabbing' : 'grab', touchAction: 'none' }}
      >
        <DragIndicatorIcon fontSize='small' />
      </IconButton>
      <ListItemText
        primary={<CategoryLabel name={name} icon={category.icon} />}
        sx={{ wordBreak: 'break-word' }}
      />
      <IconButton
        size='small'
        aria-label={t('categorySettings.moveUp', { name })}
        disabled={first || moving}
        onClick={() => onMove(-1)}
      >
        <ArrowUpwardIcon fontSize='small' />
      </IconButton>
      <IconButton
        size='small'
        aria-label={t('categorySettings.moveDown', { name })}
        disabled={last || moving}
        onClick={() => onMove(1)}
      >
        <ArrowDownwardIcon fontSize='small' />
      </IconButton>
      <IconButton size='small' aria-label={t('categorySettings.edit', { name })} onClick={onEdit}>
        <EditIcon fontSize='small' />
      </IconButton>
      <IconButton
        size='small'
        aria-label={t('categorySettings.delete', { name })}
        onClick={onDelete}
      >
        <DeleteIcon fontSize='small' />
      </IconButton>
    </ListItem>
  );
};

/** The fields below the categories that add one, with its icon, at the end. */
const AddCategoryForm: FC = () => {
  const { t } = useTranslation();
  const create = useCreateCategory();
  const [name, setName] = useState('');
  const [icon, setIcon] = useState<CategoryIcon | null>(null);
  const [error, setError] = useState<string>();

  const add = (event: FormEvent) => {
    event.preventDefault();
    const invalid = validateCatalogName(name);
    if (invalid) {
      setError(invalid);
      return;
    }
    create.mutate(
      { name, icon: icon ?? undefined },
      {
        onSuccess: () => {
          setName('');
          setIcon(null);
        },
        onError: (failure) => setError(nameError(failure)),
      },
    );
  };

  return (
    // In a column on narrow screens, where the name and the icon wouldn't fit side by side.
    <Stack
      component='form'
      direction={{ xs: 'column', sm: 'row' }}
      spacing={1}
      onSubmit={add}
      noValidate
      sx={{ alignItems: { xs: 'stretch', sm: 'flex-start' } }}
    >
      <TextField
        label={t('categorySettings.newName')}
        value={name}
        onChange={(event) => {
          setName(event.target.value);
          setError(undefined);
        }}
        error={error !== undefined}
        helperText={error}
        size='small'
        fullWidth
      />
      <CategoryIconSelect
        value={icon}
        onChange={setIcon}
        size='small'
        sx={{ flexShrink: 0, width: { sm: 240 } }}
      />
      <Button
        type='submit'
        variant='contained'
        loading={create.isPending}
        sx={{ alignSelf: { xs: 'flex-end', sm: 'auto' } }}
      >
        {t('categorySettings.add')}
      </Button>
    </Stack>
  );
};

/** The dialog's form that changes a category's name and icon. */
const EditCategoryForm: FC<{ category: ShoppingCategory; onDone: () => void }> = ({
  category,
  onDone,
}) => {
  const { t } = useTranslation();
  const update = useUpdateCategory();
  const [name, setName] = useState(category.name);
  const [icon, setIcon] = useState(category.icon);
  const [error, setError] = useState<string>();

  const save = (event: FormEvent) => {
    event.preventDefault();
    const invalid = validateCatalogName(name);
    if (invalid) {
      setError(invalid);
      return;
    }
    // Only what changed: the API keeps what is left out, so another MOD's change to the other
    // field meanwhile isn't undone.
    const changes = {
      ...(name !== category.name && { name }),
      ...(icon !== category.icon && { icon }),
    };
    update.mutate(
      { uuid: category.uuid, changes },
      { onSuccess: onDone, onError: (failure) => setError(nameError(failure)) },
    );
  };

  return (
    <form onSubmit={save} noValidate>
      <DialogTitle>{t('categorySettings.editTitle', { name: category.name })}</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ pt: 1 }}>
          <TextField
            label={t('catalog.name')}
            value={name}
            onChange={(event) => {
              setName(event.target.value);
              setError(undefined);
            }}
            error={error !== undefined}
            helperText={error}
            fullWidth
            autoFocus
          />
          <CategoryIconSelect value={icon} onChange={setIcon} />
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onDone}>{t('common.cancel')}</Button>
        <Button type='submit' variant='contained' loading={update.isPending}>
          {t('catalog.save')}
        </Button>
      </DialogActions>
    </form>
  );
};

/** Asks before deleting a category, then deletes it. */
const DeleteCategoryConfirm: FC<{ category: ShoppingCategory; onDone: () => void }> = ({
  category,
  onDone,
}) => {
  const { t } = useTranslation();
  const remove = useDeleteCategory();
  return (
    <Confirmation
      title={t('categorySettings.deleteTitle', { name: category.name })}
      text={t('categorySettings.deleteText')}
      confirmLabel={t('common.delete')}
      onConfirm={() => remove.mutate(category.uuid, { onSuccess: onDone })}
      onCancel={onDone}
      loading={remove.isPending}
      error={remove.isError ? errorMessage(remove.error) : undefined}
    />
  );
};

export default CategorySettingsPage;
