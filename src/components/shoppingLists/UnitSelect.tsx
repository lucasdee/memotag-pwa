import type { FC } from 'react';
import { MenuItem, TextField, type TextFieldProps } from '@mui/material';
import { useTranslation } from 'react-i18next';
import { ITEM_UNITS, unitSymbol } from '../../utils/items';
import type { ItemUnit } from '../../api/types';

type Props = Pick<TextFieldProps, 'label' | 'sx'> & {
  value: ItemUnit;
  onChange: (unit: ItemUnit) => void;
  /** How many of the unit, so the symbols agree with it: "1 pc", "2 pcs". */
  count?: number;
};

/** Picks what an item's quantity counts: pieces, kilograms, litres, packs or metres. */
const UnitSelect: FC<Props> = ({ value, onChange, count = 1, ...props }) => {
  // unitSymbol reads the catalogs through i18n.t: this re-renders it when the language changes.
  useTranslation();
  return (
    <TextField
      select
      value={value}
      onChange={(event) => onChange(event.target.value as ItemUnit)}
      {...props}
    >
      {ITEM_UNITS.map((unit) => (
        <MenuItem key={unit} value={unit}>
          {unitSymbol(unit, count)}
        </MenuItem>
      ))}
    </TextField>
  );
};

export default UnitSelect;
