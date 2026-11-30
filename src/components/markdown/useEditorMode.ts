import { useState } from 'react';

/** How the markdown editor shows content: formatted (Milkdown) or as markdown source. */
export type EditorMode = 'formatted' | 'markdown';

/** Where the last chosen mode is kept, so the next memo opens in it on this device. */
export const EDITOR_MODE_KEY = 'memoEditorMode';

const readMode = (): EditorMode => {
  try {
    return localStorage.getItem(EDITOR_MODE_KEY) === 'markdown' ? 'markdown' : 'formatted';
  } catch {
    // Storage can be blocked (privacy settings); then the mode just isn't remembered.
    return 'formatted';
  }
};

/** The editor mode, starting from the one last chosen on this device. */
export const useEditorMode = () => {
  const [mode, setModeState] = useState(readMode);

  const setMode = (next: EditorMode) => {
    setModeState(next);
    try {
      localStorage.setItem(EDITOR_MODE_KEY, next);
    } catch {
      // Not remembered, as above.
    }
  };

  return [mode, setMode] as const;
};
