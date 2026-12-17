import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { listUserRoles, setUserRole } from '../api/users';
import { useAuth } from '../auth/useAuth';
import type { Role, UserWithRole } from '../api/types';

const userRolesKey = ['userRoles'] as const;

/** How many users the roles list shows at most; a search finds the others. */
export const USER_ROLES_LIMIT = 20;

/**
 * Users with their global roles (admins only): the MODs and ADMINs, or with `search` anyone
 * whose username or display name contains it. The previous list stays while a search loads.
 * It holds one user more than `USER_ROLES_LIMIT` when there are more to find.
 */
export const useUserRolesQuery = (search: string) =>
  useQuery({
    queryKey: [...userRolesKey, search],
    queryFn: ({ signal }) =>
      listUserRoles({ search: search || undefined, limit: USER_ROLES_LIMIT + 1 }, signal),
    placeholderData: keepPreviousData,
  });

/**
 * Gives a user another global role. The new role shows at once in every list, which are then
 * refetched: a user given the USER role leaves the list of MODs and ADMINs. An admin's own
 * role only changes away from ADMIN, so then the signed-in user is read again instead, and the
 * lists, which only admins may load, aren't (the API would refuse them with a 403).
 */
export const useSetUserRole = () => {
  const queryClient = useQueryClient();
  const { user: me, refreshUser } = useAuth();
  return useMutation({
    mutationFn: ({ userUuid, role }: { userUuid: string; role: Role }) =>
      setUserRole(userUuid, role),
    onSuccess: (changed) => {
      queryClient.setQueriesData<UserWithRole[]>({ queryKey: userRolesKey }, (users) =>
        users?.map((user) => (user.uuid === changed.uuid ? changed : user)),
      );
      if (changed.uuid === me?.uuid) void refreshUser();
      else void queryClient.invalidateQueries({ queryKey: userRolesKey });
    },
  });
};
