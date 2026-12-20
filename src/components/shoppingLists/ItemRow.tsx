import { useId, useState, type FC } from 'react';
import { useDraggable } from '@dnd-kit/core';
import {
  Box,
  Checkbox,
  FormControlLabel,
  IconButton,
  ListItem,
  Menu,
  MenuItem,
  Typography,
} from '@mui/material';
import DragIndicatorIcon from '@mui/icons-material/DragIndicator';
import MoreVertIcon from '@mui/icons-material/MoreVert';
import { useTranslation } from 'react-i18next';
import CategoryLabel from '../catalog/CategoryLabel';
import { formatPrice, userLabel } from '../../utils/format';
import { itemLabel, itemTotalMinor, quantityText, unitPriceText } from '../../utils/items';
import type { ShoppingCategory, ShoppingListItem } from '../../api/types';

type Props = {
  item: ShoppingListItem;
  currency: string;
  /** The categories it can be moved to, in their order. */
  categories: ShoppingCategory[];
  /** The signed-in user's uuid, to say who else checked it. */
  currentUserUuid: string | undefined;
  /** Whether the user may edit, move and delete it (checking is for everyone). */
  canEdit: boolean;
  /** Whether it has a handle to drag it to another category's group. */
  draggable: boolean;
  onCheck: (checked: boolean) => void;
  onEdit: () => void;
  /** Moves it to the category, or to none with null. */
  onMove: (categoryUuid: string | null) => void;
  onDelete: () => void;
};

/**
 * One item of a shopping list: a checkbox with its name and variant (struck through once checked), its
 * quantity and unit price, note and who checked it, and what it costs. For editors, a menu to
 * edit, move or delete it and, when grouped by category, a handle to drag it into another
 * category; the menu's Move to a category does the same for touch, keyboard and screen readers.
 */
const ItemRow: FC<Props> = ({
  item,
  currency,
  categories,
  currentUserUuid,
  canEdit,
  draggable,
  onCheck,
  onEdit,
  onMove,
  onDelete,
}) => {
  const { t } = useTranslation();
  const detailsId = useId();
  const menuId = useId();
  const [menuAnchor, setMenuAnchor] = useState<HTMLElement | null>(null);
  const [choosingCategory, setChoosingCategory] = useState(false);
  // Named with its variant everywhere, so two variants of a product can be told apart.
  const name = itemLabel(item);
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, isDragging } =
    useDraggable({
      id: item.uuid,
      disabled: !draggable,
      attributes: { roleDescription: t('items.roleDescription') },
    });

  const checkedBy =
    item.checked && item.checkedByUsername && item.checkedByUuid !== currentUserUuid
      ? t('items.checkedBy', {
          user: userLabel({
            username: item.checkedByUsername,
            displayName: item.checkedByDisplayName,
          }),
        })
      : null;
  const { quantity, unit, unitPriceMinor } = item;
  const cost = itemTotalMinor(item);
  const details = [
    // One piece is what an item is unless told otherwise, and for one unit the price is the cost.
    !(quantity === 1 && unit === 'PIECE') && quantityText(quantity, unit),
    unitPriceMinor !== null && quantity !== 1 && unitPriceText(unitPriceMinor, currency, unit),
    item.description,
    checkedBy,
  ]
    .filter(Boolean)
    .join(' · ');

  const closeMenu = () => {
    setMenuAnchor(null);
    setChoosingCategory(false);
  };
  /** Closes the menu, then does what was picked. */
  const then = (action: () => void) => () => {
    closeMenu();
    action();
  };

  return (
    <ListItem
      ref={setNodeRef}
      disableGutters
      style={{
        transform: transform ? `translate3d(${transform.x}px, ${transform.y}px, 0)` : undefined,
      }}
      sx={{
        gap: 0.5,
        py: 0,
        position: 'relative',
        zIndex: isDragging ? 1 : undefined,
        bgcolor: isDragging ? 'action.selected' : undefined,
      }}
    >
      {draggable && (
        <IconButton
          ref={setActivatorNodeRef}
          {...attributes}
          {...listeners}
          size='small'
          aria-label={t('items.drag', { name })}
          // touch-action: none lets a finger drag the handle instead of scrolling the page.
          sx={{ cursor: isDragging ? 'grabbing' : 'grab', touchAction: 'none' }}
        >
          <DragIndicatorIcon fontSize='small' />
        </IconButton>
      )}
      <FormControlLabel
        sx={{ flex: 1, mr: 0, ml: draggable ? 0 : -1, minWidth: 0 }}
        control={
          <Checkbox
            checked={item.checked}
            onChange={(event) => onCheck(event.target.checked)}
            slotProps={{
              input: {
                // Named by the item alone; the details describe it.
                'aria-label': name,
                'aria-describedby': details ? detailsId : undefined,
              },
            }}
          />
        }
        label={
          <Box component='span' sx={{ display: 'block', py: 0.75, wordBreak: 'break-word' }}>
            <Typography
              component='span'
              sx={{
                display: 'block',
                textDecoration: item.checked ? 'line-through' : undefined,
                color: item.checked ? 'text.secondary' : undefined,
              }}
            >
              {name}
            </Typography>
            {details && (
              <Typography
                id={detailsId}
                component='span'
                variant='body2'
                color='text.secondary'
                sx={{ display: 'block' }}
              >
                {details}
              </Typography>
            )}
          </Box>
        }
      />
      {cost !== null && (
        <Typography
          variant='body2'
          color={item.checked ? 'text.secondary' : undefined}
          sx={{ whiteSpace: 'nowrap' }}
        >
          {formatPrice(cost, currency)}
        </Typography>
      )}
      {canEdit && (
        <>
          <IconButton
            size='small'
            aria-label={t('items.actions', { name })}
            aria-haspopup='menu'
            aria-controls={menuAnchor ? menuId : undefined}
            aria-expanded={menuAnchor ? 'true' : undefined}
            onClick={(event) => setMenuAnchor(event.currentTarget)}
          >
            <MoreVertIcon fontSize='small' />
          </IconButton>
          <Menu id={menuId} anchorEl={menuAnchor} open={menuAnchor !== null} onClose={closeMenu}>
            {choosingCategory
              ? [{ uuid: null, name: t('catalog.noCategory'), icon: null }, ...categories].map(
                  (category) => (
                    <MenuItem
                      key={category.uuid ?? ''}
                      selected={category.uuid === item.categoryUuid}
                      onClick={then(() => {
                        if (category.uuid !== item.categoryUuid) onMove(category.uuid);
                      })}
                    >
                      <CategoryLabel name={category.name} icon={category.icon} />
                    </MenuItem>
                  ),
                )
              : [
                  <MenuItem key='edit' onClick={then(onEdit)}>
                    {t('common.edit')}
                  </MenuItem>,
                  <MenuItem key='move' onClick={() => setChoosingCategory(true)}>
                    {t('items.moveTo')}
                  </MenuItem>,
                  <MenuItem key='delete' onClick={then(onDelete)}>
                    {t('common.delete')}
                  </MenuItem>,
                ]}
          </Menu>
        </>
      )}
    </ListItem>
  );
};

export default ItemRow;
