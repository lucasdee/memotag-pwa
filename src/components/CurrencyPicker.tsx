import { useMemo, type FC } from 'react';
import { Autocomplete, TextField } from '@mui/material';
import { useTranslation } from 'react-i18next';

/** The currencies the browser can format; the API only accepts those its `Intl` knows. */
const CURRENCIES = Intl.supportedValuesOf('currency');

type Props = {
  /** An ISO 4217 code, such as PLN. */
  value: string;
  onChange: (currency: string) => void;
  helperText?: string;
  disabled?: boolean;
};

/**
 * Picks a currency, found by its code or by its name in the app's language: "PLN – Polish zloty".
 */
const CurrencyPicker: FC<Props> = ({ value, onChange, helperText, disabled }) => {
  const { t, i18n } = useTranslation();
  const names = useMemo(
    () => new Intl.DisplayNames([i18n.language], { type: 'currency' }),
    [i18n.language],
  );

  return (
    <Autocomplete
      options={CURRENCIES}
      value={value}
      onChange={(_event, currency) => onChange(currency)}
      getOptionLabel={(code) => t('currency.option', { code, name: names.of(code) ?? code })}
      disableClearable
      disabled={disabled}
      renderInput={(params) => (
        <TextField {...params} label={t('currency.label')} helperText={helperText} />
      )}
    />
  );
};

export default CurrencyPicker;
