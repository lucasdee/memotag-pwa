import type { FC } from 'react';
import { MenuItem, TextField, type TextFieldProps } from '@mui/material';
import { useTranslation } from 'react-i18next';
import CategoryLabel from './CategoryLabel';
import { CATEGORY_ICONS, iconLabel } from '../../utils/categoryIcons';
import type { CategoryIcon } from '../../api/types';

type Props = Pick<TextFieldProps, 'size' | 'sx'> & {
  value: CategoryIcon | null;
  onChange: (icon: CategoryIcon | null) => void;
};

/** Picks the icon a category shows, or none. */
const CategoryIconSelect: FC<Props> = ({ value, onChange, ...props }) => {
  // iconLabel reads the catalogs through i18n.t: this re-renders it when the language changes.
  const { t } = useTranslation();
  return (
    <TextField
      select
      label={t('categorySettings.icon')}
      // '' for none: a select's value can't be null.
      value={value ?? ''}
      onChange={(event) => onChange((event.target.value as CategoryIcon | '') || null)}
      {...props}
    >
      <MenuItem value=''>{t('categorySettings.noIcon')}</MenuItem>
      {CATEGORY_ICONS.map((icon) => (
        <MenuItem key={icon} value={icon}>
          <CategoryLabel name={iconLabel(icon)} icon={icon} />
        </MenuItem>
      ))}
    </TextField>
  );
};

export default CategoryIconSelect;
