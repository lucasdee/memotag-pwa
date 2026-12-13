import type { SvgIconComponent } from '@mui/icons-material';
import BatteryAlertIcon from '@mui/icons-material/BatteryAlert';
import Battery20Icon from '@mui/icons-material/Battery20';
import Battery30Icon from '@mui/icons-material/Battery30';
import Battery50Icon from '@mui/icons-material/Battery50';
import Battery60Icon from '@mui/icons-material/Battery60';
import Battery80Icon from '@mui/icons-material/Battery80';
import Battery90Icon from '@mui/icons-material/Battery90';
import BatteryFullIcon from '@mui/icons-material/BatteryFull';
import BatteryCharging20Icon from '@mui/icons-material/BatteryCharging20';
import BatteryCharging30Icon from '@mui/icons-material/BatteryCharging30';
import BatteryCharging50Icon from '@mui/icons-material/BatteryCharging50';
import BatteryCharging60Icon from '@mui/icons-material/BatteryCharging60';
import BatteryCharging80Icon from '@mui/icons-material/BatteryCharging80';
import BatteryCharging90Icon from '@mui/icons-material/BatteryCharging90';
import BatteryChargingFullIcon from '@mui/icons-material/BatteryChargingFull';

// The levels MUI has a battery icon for, with the icon for each, from the lowest.
const steps = [0.2, 0.3, 0.5, 0.6, 0.8, 0.9, 1];
const icons = [
  Battery20Icon,
  Battery30Icon,
  Battery50Icon,
  Battery60Icon,
  Battery80Icon,
  Battery90Icon,
  BatteryFullIcon,
];
const chargingIcons = [
  BatteryCharging20Icon,
  BatteryCharging30Icon,
  BatteryCharging50Icon,
  BatteryCharging60Icon,
  BatteryCharging80Icon,
  BatteryCharging90Icon,
  BatteryChargingFullIcon,
];

/**
 * The icon for a battery `level` (0 to 1): the highest step it has reached, so it never shows
 * more charge than there is, and an alert below 20% unless it is charging.
 */
export const batteryIcon = (level: number, charging: boolean): SvgIconComponent => {
  const step = steps.filter((reached) => level >= reached).length - 1;
  if (step < 0) return charging ? BatteryCharging20Icon : BatteryAlertIcon;
  return (charging ? chargingIcons : icons)[step];
};
