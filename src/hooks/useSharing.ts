import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { assignMemo, listAssignments, removeAssignment } from '../api/memos';
import { hasStatus } from '../api/errors';
import { assignmentsKey, useForgetMemo } from './useMemos';
import type { MemoAssignment, MemoListItem, Role } from '../api/types';

/** What users can be given a role on, by assigning them. Shopping lists join next. */
export type SharedKind = 'memo';

/** A text key for each kind, for the texts that name the kind of item. */
export type KindTexts = Record<SharedKind, string>;

/**
 * A shared item as the sharing components need it: which kind it is, its uuid, title and
 * author, and the signed-in user's role on it.
 */
export type SharedTarget = {
  kind: SharedKind;
  uuid: string;
  title: string;
  authorUuid: string;
  role: Role;
};

/** One user's assignment to a shared item, as its assignees are listed. */
export type Assignment = MemoAssignment;

/** A memo, with the signed-in user's role on it, as a shared item. */
export const memoTarget = ({ memo, role }: MemoListItem): SharedTarget => ({
  kind: 'memo',
  uuid: memo.uuid,
  title: memo.title,
  authorUuid: memo.authorUuid,
  role,
});

/** Each kind's API calls for sharing, and the cache key of an item's assignees. */
const SHARING = {
  memo: {
    assignmentsKey,
    listAssignments,
    assign: (memoUuid: string, userUuid: string, role?: Role) =>
      assignMemo({ memoUuid, userUuid, role }),
    removeAssignment,
  },
} satisfies Record<SharedKind, unknown>;

type Target = Pick<SharedTarget, 'kind' | 'uuid'>;

/** Everyone a shared item is assigned to, oldest assignment first. */
export const useAssignmentsQuery = ({ kind, uuid }: Target) =>
  useQuery({
    queryKey: SHARING[kind].assignmentsKey(uuid),
    queryFn: () => SHARING[kind].listAssignments(uuid),
  });

/**
 * Assigns a shared item to another user. That doesn't change the caller's own lists, so only
 * the item's assignees are refetched.
 */
export const useAssign = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ kind, uuid, userUuid, role }: Target & { userUuid: string; role?: Role }) =>
      SHARING[kind].assign(uuid, userUuid, role),
    onSuccess: (_data, { kind, uuid }) =>
      queryClient.invalidateQueries({ queryKey: SHARING[kind].assignmentsKey(uuid) }),
  });
};

type RemoveAssignmentVariables = Target & {
  userUuid: string;
  /** Whether the user removes their own assignment, i.e. leaves the item. */
  leaving: boolean;
};

/**
 * Removes an assignment and refetches the item's assignees. Leaving an item forgets it like
 * deleting does, as the user no longer has access. A 404 means someone else already removed
 * it, so the assignees are refetched then too.
 */
export const useRemoveAssignment = () => {
  const queryClient = useQueryClient();
  const forget = { memo: useForgetMemo() } satisfies Record<SharedKind, (uuid: string) => void>;
  const refetchAssignments = ({ kind, uuid }: Target) =>
    queryClient.invalidateQueries({ queryKey: SHARING[kind].assignmentsKey(uuid) });
  return useMutation({
    mutationFn: ({ kind, uuid, userUuid }: RemoveAssignmentVariables) =>
      SHARING[kind].removeAssignment(uuid, userUuid),
    onSuccess: (_data, target) => {
      if (target.leaving) {
        forget[target.kind](target.uuid);
        return;
      }
      return refetchAssignments(target);
    },
    onError: (error, target) => {
      if (hasStatus(error, 404)) void refetchAssignments(target);
    },
  });
};
