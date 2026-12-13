import { useId, type FC } from 'react';
import { FormControlLabel, Stack, Switch, Typography } from '@mui/material';

type Props = {
  /** What the switch turns on, next to it and naming it. */
  label: string;
  /** More about the setting, shown below the switch and read with it. */
  help: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
};

/** An on/off setting: a switch with its label, and help text below that describes it. */
const SwitchSetting: FC<Props> = ({ label, help, checked, onChange, disabled }) => {
  const helpId = useId();

  return (
    <Stack spacing={0.5}>
      <FormControlLabel
        label={label}
        slotProps={{ typography: { sx: { ml: '0.5em' } } }}
        control={
          <Switch
            checked={checked}
            disabled={disabled}
            onChange={(_event, next) => onChange(next)}
            slotProps={{ input: { 'aria-describedby': helpId } }}
          />
        }
      />
      <Typography id={helpId} variant='caption' color='text.secondary'>
        {help}
      </Typography>
    </Stack>
  );
};

export default SwitchSetting;
