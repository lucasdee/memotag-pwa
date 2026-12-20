import { useEffect, useId, useRef, type FC } from 'react';
import { Box, Chip, Stack, Typography } from '@mui/material';
import { useTranslation } from 'react-i18next';
import type { Product } from '../../api/types';

type Props = {
  /** The product picked, which has variants. */
  product: Product;
  /** Whether the list already has the product as this variant, to say so. */
  onList: (variant: string) => boolean;
  /** Adds the product as the variant chosen, or without one for Any. */
  onChoose: (variant?: string) => void;
  /** Closes it without adding anything (Escape). */
  onCancel: () => void;
};

/**
 * Asks which variant of a product to add, one button each: the default first, selected and
 * focused so that Enter takes it, then the others in the product's order, then Any.
 */
const VariantChooser: FC<Props> = ({ product, onList, onChoose, onCancel }) => {
  const { t } = useTranslation();
  const labelId = useId();
  const first = useRef<HTMLDivElement>(null);
  const { variants, defaultVariant } = product;
  const ordered = defaultVariant
    ? [defaultVariant, ...variants.filter((variant) => variant !== defaultVariant)]
    : variants;

  // A chip is a div, which React's autoFocus doesn't focus.
  useEffect(() => first.current?.focus(), []);

  return (
    <Box
      role='group'
      aria-labelledby={labelId}
      onKeyDown={(event) => {
        if (event.key === 'Escape') onCancel();
      }}
    >
      <Typography id={labelId} variant='body2' color='text.secondary'>
        {t('items.whichVariant', { name: product.name })}
      </Typography>
      <Stack direction='row' sx={{ flexWrap: 'wrap', gap: 1, mt: 0.5 }}>
        {ordered.map((variant, index) => (
          <Chip
            key={variant}
            ref={index === 0 ? first : undefined}
            label={onList(variant) ? t('items.variantOnList', { variant }) : variant}
            {...(variant === defaultVariant
              ? { color: 'primary', variant: 'filled' }
              : { variant: 'outlined' })}
            onClick={() => onChoose(variant)}
          />
        ))}
        <Chip label={t('items.anyVariant')} variant='outlined' onClick={() => onChoose()} />
      </Stack>
    </Box>
  );
};

export default VariantChooser;
