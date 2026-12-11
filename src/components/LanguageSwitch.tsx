import type { FC } from 'react';
import { Box } from '@mui/material';
import LanguageIcon from '@mui/icons-material/Language';
import { useTranslation } from 'react-i18next';
import OptionSwitch, { type SwitchOption } from './OptionSwitch';
import type { LabelKey } from '../i18n/i18n';
import type { Language, LanguagePreference } from '../i18n/languagePreference';

/** A language's code in place of an icon, sized like one. Its name says the same, so hidden. */
const LanguageCode: FC<{ language: Language }> = ({ language }) => (
  <Box
    component='span'
    aria-hidden
    sx={{ width: 20, fontSize: 12, fontWeight: 700, lineHeight: '20px', textAlign: 'center' }}
  >
    {language.toUpperCase()}
  </Box>
);

// Each language is named in itself, the same in every language (`lang` tells screen readers).
const options: (Omit<SwitchOption<LanguagePreference>, 'label'> & { labelKey: LabelKey })[] = [
  {
    value: 'system',
    labelKey: 'localSettings.languages.system',
    icon: <LanguageIcon fontSize='small' />,
  },
  {
    value: 'en',
    labelKey: 'localSettings.languages.en',
    icon: <LanguageCode language='en' />,
    lang: 'en',
  },
  {
    value: 'pl',
    labelKey: 'localSettings.languages.pl',
    icon: <LanguageCode language='pl' />,
    lang: 'pl',
  },
];

type Props = {
  value: LanguagePreference;
  onChange: (preference: LanguagePreference) => void;
  /** The id of the element that labels the switch. */
  labelledBy: string;
  /** The id of an element with more about the choice. */
  describedBy?: string;
};

/** Picks the app's language: the browser's (system), English or Polish. */
const LanguageSwitch: FC<Props> = (props) => {
  const { t } = useTranslation();
  return (
    <OptionSwitch
      options={options.map(({ labelKey, ...option }) => ({ ...option, label: t(labelKey) }))}
      {...props}
    />
  );
};

export default LanguageSwitch;
