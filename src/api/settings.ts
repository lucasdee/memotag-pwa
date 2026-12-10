import { apiFetch } from './client';
import { authFetch } from './session';
import type { SystemSettings, SystemSettingsUpdateRequest } from './types';

/**
 * The system settings. The API answers without a token, so the pages shown before logging
 * in can tell whether registration is open.
 */
export const getSystemSettings = (signal?: AbortSignal) =>
  apiFetch<SystemSettings>('/settings', { signal });

/** Changes the system settings and returns them all. Only admins may: anyone else gets a 403. */
export const updateSystemSettings = (body: SystemSettingsUpdateRequest) =>
  authFetch<SystemSettings>('/settings', { method: 'PATCH', body });
