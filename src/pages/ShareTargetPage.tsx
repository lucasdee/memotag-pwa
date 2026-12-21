import { useEffect, type FC } from 'react';
import { useNavigate } from 'react-router';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../auth/useAuth';
import type { NoticeState } from '../hooks/useNotice';
import { readMemoDraft, saveMemoDraft, type CopyState } from '../utils/memoDrafts';
import { addToDraft, readShare, removeShare } from '../utils/shareTarget';

/**
 * Where text, links and files shared from other apps arrive (`share_target` in vite.config.ts).
 * Shows nothing itself: it opens the new-memo form with what was shared, in place of this
 * address. The form starts from a kept draft if there is one, so the share is added to that
 * first, or it would stay out of sight until the draft is discarded.
 */
const ShareTargetPage: FC = () => {
  const { user } = useAuth();
  const { t } = useTranslation();
  const navigate = useNavigate();
  const userUuid = user?.uuid;

  useEffect(() => {
    if (!userUuid) return;
    // In development, StrictMode runs this twice: only the second run opens the form.
    let active = true;
    const openForm = async () => {
      const shared = await readShare();
      if (!active) return;
      const state: CopyState & NoticeState = { copyOf: shared };
      const draft = shared.content ? readMemoDraft(userUuid, null) : null;
      if (draft) {
        saveMemoDraft(userUuid, null, { ...draft, values: addToDraft(draft.values, shared) });
        state.notice = t('notices.addedToDraft');
      }
      void removeShare();
      navigate('/memos/new', { replace: true, state });
    };
    void openForm();
    return () => {
      active = false;
    };
  }, [userUuid, navigate, t]);

  return null;
};

export default ShareTargetPage;
