import { createContext } from 'react';

/**
 * Tells the app bar whether the page has unsaved changes, so Log out can ask first.
 * AppLayout provides it; useUnsavedChangesGuard reports to it. Outside AppLayout it does
 * nothing.
 */
export const UnsavedChangesContext = createContext<(dirty: boolean) => void>(() => {});
