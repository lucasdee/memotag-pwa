import type { FC } from 'react';
import SettingsBrightnessIcon from '@mui/icons-material/SettingsBrightness';
import LightModeIcon from '@mui/icons-material/LightMode';
import DarkModeIcon from '@mui/icons-material/DarkMode';
import Brightness1Icon from '@mui/icons-material/Brightness1';
import OptionSwitch, { type SwitchOption } from './OptionSwitch';
import type { ThemePreference } from '../theme/themePreference';

const options: SwitchOption<ThemePreference>[] = [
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
const ThemeSwitch: FC<Props> = (props) => <OptionSwitch options={options} {...props} />;

export default ThemeSwitch;
