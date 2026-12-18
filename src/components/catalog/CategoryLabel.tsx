import type { FC } from 'react';
import { Box } from '@mui/material';
import { ICON_FILES } from '../../utils/categoryIcons';
import type { CategoryIcon } from '../../api/types';

type Props = {
  name: string;
  icon: CategoryIcon | null;
};

/**
 * A category's name after its icon, if it has one. The icon is decorative, as the name says it
 * all, and is painted in the colour of the text around it: its drawing is only a mask, so it
 * suits every theme. `data-icon` lets tests find it.
 */
const CategoryLabel: FC<Props> = ({ name, icon }) => {
  // An icon the API added after this version of the app was loaded has no drawing here yet: it
  // shows only the name until the app is reloaded, rather than a gap and a request for "undefined".
  const src = icon ? (ICON_FILES as Partial<Record<string, string>>)[icon] : undefined;
  if (!src) return name;
  return (
    <Box
      component='span'
      sx={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 0.75,
        // Its baseline would be the empty icon's bottom edge, which raised the box and made the
        // line a few pixels taller than one without an icon.
        verticalAlign: 'top',
      }}
    >
      <Box
        component='span'
        aria-hidden
        data-icon={icon}
        sx={{
          flexShrink: 0,
          width: '1.25em',
          height: '1.25em',
          bgcolor: 'currentColor',
          mask: `url("${src}") center / contain no-repeat`,
        }}
      />
      {name}
    </Box>
  );
};

export default CategoryLabel;
