import { useSearchParams } from 'react-router';
import type { MemoSearch as Search } from './useMemos';

/**
 * A list's search in the page's URL (`?q=…&tag=a&tag=b&match=any`), so Back and reloads keep
 * it: the memo list's and the shopping lists'.
 */
export const useSearchInUrl = (): [Search, (search: Search) => void] => {
  const [params, setParams] = useSearchParams();
  const search: Search = {
    q: params.get('q') ?? '',
    tags: params.getAll('tag'),
    match: params.get('match') === 'any' ? 'any' : 'all',
  };
  const setSearch = ({ q, tags, match }: Search) => {
    const next = new URLSearchParams();
    if (q) next.set('q', q);
    for (const tag of tags) next.append('tag', tag);
    if (match === 'any') next.set('match', match);
    // flushSync: the router otherwise renders the new address in a transition, which input
    // events keep interrupting, so the fields would still hold the old search at the next
    // keystroke or pick and build on it: picking two tags quickly kept only the second.
    void setParams(next, { replace: true, flushSync: true });
  };
  return [search, setSearch];
};
