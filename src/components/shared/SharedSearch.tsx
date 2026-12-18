import { useId, useState, type FC } from 'react';
import {
  Accordion,
  AccordionDetails,
  AccordionSummary,
  Autocomplete,
  Box,
  Button,
  Chip,
  FormControl,
  FormControlLabel,
  FormLabel,
  Radio,
  RadioGroup,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import { useTranslation } from 'react-i18next';
import {
  isMemoSearchActive,
  NO_MEMO_SEARCH,
  type MemoSearch as Search,
} from '../../hooks/useMemos';
import type { KindTexts, SharedKind } from '../../hooks/useSharing';

// Texts that name the kind of item, one flat map each, which i18next-cli can follow.
const TITLE_LABEL = {
  memo: 'memos.search.titleLabel',
  list: 'shoppingLists.search.titleLabel',
} as const satisfies KindTexts;
const TAG_COUNT = {
  memo: 'memos.search.tagCount',
  list: 'shoppingLists.search.tagCount',
} as const satisfies KindTexts;
const MATCH_LABEL = {
  memo: 'memos.search.matchLabel',
  list: 'shoppingLists.search.matchLabel',
} as const satisfies KindTexts;

/** The API's limits: `q` is at most a title's length, and at most 10 tags filter at once. */
const MAX_SEARCH_LENGTH = 128;
const MAX_SEARCH_TAGS = 10;

type Props = {
  kind: SharedKind;
  /** The tags to filter by, with how many of the user's items carry each. */
  tagCounts: { name: string; count: number }[];
  value: Search;
  onChange: (value: Search) => void;
  /** Titles of the current results, offered while typing a title. */
  titleSuggestions: string[];
};

/**
 * Searches a list of memos or other shared items: by title (with the current results' titles as
 * suggestions), always shown, and in an accordion by tags (the user's tags, with their counts)
 * and whether an item needs all of the tags or any of them.
 */
const SharedSearch: FC<Props> = ({ kind, tagCounts, value, onChange, titleSuggestions }) => {
  const { t } = useTranslation();
  const id = useId();
  // Controlled, so it opens once when the page opens with tags, then only when the user toggles it.
  const [expanded, setExpanded] = useState(value.tags.length > 0);
  const counts = new Map(tagCounts.map((tag) => [tag.name, tag.count]));
  // Picked tags stay options even when no memo carries them any more, or MUI warns.
  const tagOptions = [...new Set([...value.tags, ...counts.keys()])];
  const active = isMemoSearchActive(value);
  const change = (changes: Partial<Search>) => onChange({ ...value, ...changes });

  return (
    <Stack spacing={2} sx={{ mb: 4 }}>
      <Autocomplete
        freeSolo
        value={value.q}
        onChange={(_event, q) => change({ q: q ?? '' })}
        inputValue={value.q}
        onInputChange={(_event, q) => change({ q })}
        options={titleSuggestions}
        // The API already filtered them.
        filterOptions={(options) => options}
        renderInput={(params) => (
          <TextField
            {...params}
            label={t(TITLE_LABEL[kind])}
            slotProps={{
              ...params.slotProps,
              htmlInput: { ...params.slotProps.htmlInput, maxLength: MAX_SEARCH_LENGTH },
            }}
          />
        )}
      />
      <Accordion
        variant='outlined'
        disableGutters
        expanded={expanded}
        onChange={(_event, next) => setExpanded(next)}
        slotProps={{ heading: { component: 'h2' } }}
      >
        {/* The id names the region of the details too. */}
        <AccordionSummary id={`${id}-summary`} expandIcon={<ExpandMoreIcon />}>
          <Stack direction='row' spacing={1} sx={{ alignItems: 'center' }}>
            <Typography component='span'>{t('memos.search.byTags')}</Typography>
            {value.tags.length > 0 && (
              <Chip label={t('memos.search.filtered')} size='small' color='primary' />
            )}
          </Stack>
        </AccordionSummary>
        <AccordionDetails>
          <Stack spacing={2}>
            <Autocomplete
              multiple
              filterSelectedOptions
              value={value.tags}
              onChange={(_event, tags) => change({ tags })}
              options={tagOptions}
              getOptionDisabled={() => value.tags.length >= MAX_SEARCH_TAGS}
              renderOption={({ key, ...props }, tag) => (
                <Box component='li' key={key} {...props} sx={{ gap: 1 }}>
                  {tag}
                  <Typography component='span' variant='body2' color='text.secondary'>
                    {t(TAG_COUNT[kind], { count: counts.get(tag) ?? 0 })}
                  </Typography>
                </Box>
              )}
              renderInput={(params) => <TextField {...params} label={t('common.tags')} />}
            />
            <FormControl disabled={value.tags.length < 2}>
              <FormLabel id={`${id}-match`}>{t(MATCH_LABEL[kind])}</FormLabel>
              <RadioGroup
                row
                aria-labelledby={`${id}-match`}
                value={value.match}
                onChange={(_event, match) => change({ match: match === 'any' ? 'any' : 'all' })}
              >
                <FormControlLabel
                  value='all'
                  control={<Radio />}
                  label={t('memos.search.matchAll')}
                />
                <FormControlLabel
                  value='any'
                  control={<Radio />}
                  label={t('memos.search.matchAny')}
                />
              </RadioGroup>
            </FormControl>
            {active && (
              <Box>
                <Button onClick={() => onChange(NO_MEMO_SEARCH)}>{t('memos.search.clear')}</Button>
              </Box>
            )}
          </Stack>
        </AccordionDetails>
      </Accordion>
    </Stack>
  );
};

export default SharedSearch;
