import { useState } from 'react';
import { readChoice, writeStored } from '../../utils/storage';

/** How the markdown editor shows content: formatted (Milkdown) or as markdown source. */
export type EditorMode = 'formatted' | 'markdown';

const EDITOR_MODES: readonly EditorMode[] = ['formatted', 'markdown'];

/** Where the last chosen mode is kept, so the next memo opens in it on this device. */
export const EDITOR_MODE_KEY = 'memoEditorMode';

/** The editor mode, starting from the one last chosen on this device. */
export const useEditorMode = () => {
  const [mode, setModeState] = useState(() =>
    readChoice(EDITOR_MODE_KEY, EDITOR_MODES, 'formatted'),
  );

  const setMode = (next: EditorMode) => {
    setModeState(next);
    writeStored(EDITOR_MODE_KEY, next);
  };

  return [mode, setMode] as const;
};
