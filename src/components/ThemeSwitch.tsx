import type { FC } from 'react';
import { useTranslation } from 'react-i18next';
import SettingsBrightnessIcon from '@mui/icons-material/SettingsBrightness';
import LightModeIcon from '@mui/icons-material/LightMode';
import DarkModeIcon from '@mui/icons-material/DarkMode';
import Brightness1Icon from '@mui/icons-material/Brightness1';
import OptionSwitch, { type SwitchOption } from './OptionSwitch';
import type { ThemePreference } from '../theme/themePreference';
import type { LabelKey } from '../i18n/i18n';

const options: (Omit<SwitchOption<ThemePreference>, 'label'> & { labelKey: LabelKey })[] = [
  {
    value: 'system',
    labelKey: 'localSettings.themes.system',
    icon: <SettingsBrightnessIcon fontSize='small' />,
  },
  {
    value: 'light',
    labelKey: 'localSettings.themes.light',
    icon: <LightModeIcon fontSize='small' />,
  },
  { value: 'dark', labelKey: 'localSettings.themes.dark', icon: <DarkModeIcon fontSize='small' /> },
  {
    value: 'extraDark',
    labelKey: 'localSettings.themes.extraDark',
    icon: <Brightness1Icon fontSize='small' />,
  },
];

type Props = {
  value: ThemePreference;
  onChange: (preference: ThemePreference) => void;
  /** The id of the element that labels the switch. */
  labelledBy: string;
};

/** Picks the app's theme: the system's (browser's) own, light, dark or extra dark. */
const ThemeSwitch: FC<Props> = (props) => {
  const { t } = useTranslation();
  return (
    <OptionSwitch
      options={options.map(({ labelKey, ...option }) => ({ ...option, label: t(labelKey) }))}
      {...props}
    />
  );
};

export default ThemeSwitch;
