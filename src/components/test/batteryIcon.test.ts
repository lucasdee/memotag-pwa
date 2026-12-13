import { describe, expect, it } from 'vitest';
import BatteryAlertIcon from '@mui/icons-material/BatteryAlert';
import Battery20Icon from '@mui/icons-material/Battery20';
import Battery50Icon from '@mui/icons-material/Battery50';
import Battery90Icon from '@mui/icons-material/Battery90';
import BatteryFullIcon from '@mui/icons-material/BatteryFull';
import BatteryCharging20Icon from '@mui/icons-material/BatteryCharging20';
import BatteryCharging80Icon from '@mui/icons-material/BatteryCharging80';
import BatteryChargingFullIcon from '@mui/icons-material/BatteryChargingFull';
import { batteryIcon } from '../batteryIcon';

describe('batteryIcon', () => {
  it('shows the highest step the level has reached', () => {
    expect(batteryIcon(0.2, false)).toBe(Battery20Icon);
    expect(batteryIcon(0.59, false)).toBe(Battery50Icon);
    expect(batteryIcon(0.99, false)).toBe(Battery90Icon);
    expect(batteryIcon(1, false)).toBe(BatteryFullIcon);
  });

  it('warns below 20%', () => {
    expect(batteryIcon(0.19, false)).toBe(BatteryAlertIcon);
    expect(batteryIcon(0, false)).toBe(BatteryAlertIcon);
  });

  it('shows the charging icons while charging, without the warning', () => {
    expect(batteryIcon(0.05, true)).toBe(BatteryCharging20Icon);
    expect(batteryIcon(0.85, true)).toBe(BatteryCharging80Icon);
    expect(batteryIcon(1, true)).toBe(BatteryChargingFullIcon);
  });
});
