import { useId, type ReactElement } from 'react';
import { Stack, ToggleButton, ToggleButtonGroup, Typography } from '@mui/material';
import type { LabelKey } from '../i18n/i18n';

/** One choice of an OptionSwitch. */
export type SwitchOption<T extends string> = {
  value: T;
  label: string;
  icon: ReactElement;
  /** The language of the label, when it isn't the page's (a language named in itself). */
  lang?: string;
};

/**
 * A choice as a static list declares it, with its label's key. The file that lists the keys
 * also translates them: i18next-cli only links `t(labelKey)` to the keys of a list in the same
 * file, and would report them as unused otherwise.
 */
export type KeyedSwitchOption<T extends string> = Omit<SwitchOption<T>, 'label'> & {
  labelKey: LabelKey;
};

type Props<T extends string> = {
  /** What the switch sets, shown above it and naming it. */
  label: string;
  /** More about the choice, shown below the switch, if there is more to say. */
  help?: string;
  options: SwitchOption<T>[];
  value: T;
  onChange: (value: T) => void;
};

/**
 * A setting that picks one of a few options: its label, a grid of toggle buttons with an icon
 * and a label each (one row on wider screens, rows of two on narrow ones), and help text.
 */
const OptionSwitch = <T extends string>({ label, help, options, value, onChange }: Props<T>) => {
  const labelId = useId();
  const helpId = useId();

  return (
    <Stack spacing={1}>
      <Typography id={labelId} variant='body2' color='text.secondary'>
        {label}
      </Typography>
      <ToggleButtonGroup
        exclusive
        size='small'
        aria-labelledby={labelId}
        aria-describedby={help ? helpId : undefined}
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
        {options.map(({ value: option, label: optionLabel, icon, lang }) => (
          <ToggleButton key={option} value={option} lang={lang}>
            {icon}
            {optionLabel}
          </ToggleButton>
        ))}
      </ToggleButtonGroup>
      {help && (
        <Typography id={helpId} variant='caption' color='text.secondary'>
          {help}
        </Typography>
      )}
    </Stack>
  );
};

export default OptionSwitch;
