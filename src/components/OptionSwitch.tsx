import type { ReactElement } from 'react';
import { ToggleButton, ToggleButtonGroup } from '@mui/material';

/** One choice of an OptionSwitch. */
export type SwitchOption<T extends string> = {
  value: T;
  label: string;
  icon: ReactElement;
  /** The language of the label, when it isn't the page's (a language named in itself). */
  lang?: string;
};

type Props<T extends string> = {
  options: SwitchOption<T>[];
  value: T;
  onChange: (value: T) => void;
  /** The id of the element that labels the switch. */
  labelledBy: string;
  /** The id of an element with more about the choice, if there is one. */
  describedBy?: string;
};

/**
 * Picks one of a few options, as a grid of toggle buttons with an icon and a label: one row
 * on wider screens, rows of two on narrow ones. Used for the settings.
 */
const OptionSwitch = <T extends string>({
  options,
  value,
  onChange,
  labelledBy,
  describedBy,
}: Props<T>) => (
  <ToggleButtonGroup
    exclusive
    size='small'
    aria-labelledby={labelledBy}
    aria-describedby={describedBy}
    value={value}
    // Clicking the current option again gives null: keep it.
    onChange={(_, next: T | null) => next && onChange(next)}
    sx={{
      display: 'grid',
      gridTemplateColumns: {
        xs: 'repeat(2, 1fr)',
        sm: `repeat(${Math.max(options.length, 2)}, 1fr)`,
      },
      '& .MuiToggleButton-root': { gap: 1, textTransform: 'none' },
      // ToggleButtonGroup joins its buttons' borders in one row; in a grid, keep them all.
      '& .MuiToggleButtonGroup-grouped': {
        m: 0,
        border: 1,
        borderColor: 'divider',
        borderRadius: 1,
      },
      gap: 1,
    }}
  >
    {options.map(({ value: option, label, icon, lang }) => (
      <ToggleButton key={option} value={option} lang={lang}>
        {icon}
        {label}
      </ToggleButton>
    ))}
  </ToggleButtonGroup>
);

export default OptionSwitch;
