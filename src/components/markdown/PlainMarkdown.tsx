import type { FC } from 'react';
import { Typography } from '@mui/material';
import { LINE_HEIGHT_EM } from './markdownSx';

/** Markdown as plain text, shown while Milkdown loads. */
const PlainMarkdown: FC<{ value: string }> = ({ value }) => (
  <Typography
    component='div'
    sx={{ whiteSpace: 'pre-wrap', wordBreak: 'break-word', lineHeight: LINE_HEIGHT_EM }}
  >
    {value}
  </Typography>
);

export default PlainMarkdown;
