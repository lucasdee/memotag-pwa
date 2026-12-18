import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { getSystemSettings, updateSystemSettings } from '../api/settings';
import type { SystemSettings } from '../api/types';

const systemSettingsKey = ['systemSettings'] as const;

/** The system settings, which anyone may read, signed in or not. */
export const useSystemSettingsQuery = () =>
  useQuery({
    queryKey: systemSettingsKey,
    queryFn: ({ signal }) => getSystemSettings(signal),
  });

/**
 * Whether registration is open. While the settings load, or if they can't be loaded, it
 * counts as open: the API refuses the registration anyway if it isn't, and a closed
 * registration greyed out by mistake would be worse than one offered by mistake.
 */
export const useRegistrationEnabled = (): boolean =>
  useSystemSettingsQuery().data?.registrationEnabled ?? true;

/** The currency prices are in; the API's default, PLN, while the settings load. */
export const useCurrency = (): string => useSystemSettingsQuery().data?.currency ?? 'PLN';

/** Changes the system settings (admins only) and keeps the returned ones. */
export const useUpdateSystemSettings = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: updateSystemSettings,
    onSuccess: (settings) => queryClient.setQueryData(systemSettingsKey, settings),
  });
};

/**
 * Records that registration is closed, after the API refused one: the settings were older
 * than the admin's change. Refetches them too, in case it has reopened since.
 */
export const useRegistrationRefused = () => {
  const queryClient = useQueryClient();
  return () => {
    // Settings that never loaded stay unloaded: the refetch below brings them.
    queryClient.setQueryData<SystemSettings>(
      systemSettingsKey,
      (settings) => settings && { ...settings, registrationEnabled: false },
    );
    void queryClient.invalidateQueries({ queryKey: systemSettingsKey });
  };
};
