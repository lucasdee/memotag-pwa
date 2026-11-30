import type { FC, ReactElement } from 'react';
import { ToggleButton, ToggleButtonGroup } from '@mui/material';
import SettingsBrightnessIcon from '@mui/icons-material/SettingsBrightness';
import LightModeIcon from '@mui/icons-material/LightMode';
import DarkModeIcon from '@mui/icons-material/DarkMode';
import Brightness1Icon from '@mui/icons-material/Brightness1';
import type { ThemePreference } from '../theme/themePreference';

const options: { value: ThemePreference; label: string; icon: ReactElement }[] = [
  { value: 'system', label: 'System', icon: <SettingsBrightnessIcon fontSize='small' /> },
  { value: 'light', label: 'Light', icon: <LightModeIcon fontSize='small' /> },
  { value: 'dark', label: 'Dark', icon: <DarkModeIcon fontSize='small' /> },
  { value: 'extraDark', label: 'Extra dark', icon: <Brightness1Icon fontSize='small' /> },
];

type Props = {
  value: ThemePreference;
  onChange: (preference: ThemePreference) => void;
  /** The id of the element that labels the switch. */
  labelledBy: string;
};

/** Picks the app's theme: the system's (browser's) own, light, dark or extra dark. */
const ThemeSwitch: FC<Props> = ({ value, onChange, labelledBy }) => (
  <ToggleButtonGroup
    exclusive
    size='small'
    aria-labelledby={labelledBy}
    value={value}
    // Clicking the current theme again gives null: keep it.
    onChange={(_, next: ThemePreference | null) => next && onChange(next)}
    // Two rows of two on narrow screens, one row otherwise.
    sx={{
      display: 'grid',
      gridTemplateColumns: { xs: 'repeat(2, 1fr)', sm: 'repeat(4, 1fr)' },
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
    {options.map(({ value: option, label, icon }) => (
      <ToggleButton key={option} value={option}>
        {icon}
        {label}
      </ToggleButton>
    ))}
  </ToggleButtonGroup>
);

export default ThemeSwitch;
