import { useId, useState, type FC } from 'react';
import { Button, Menu, MenuItem, type ButtonProps } from '@mui/material';
import DownloadOutlinedIcon from '@mui/icons-material/DownloadOutlined';
import { useTranslation } from 'react-i18next';
import { downloadMarkdown, markdownFile, type MarkdownFormat } from '../../utils/markdownFile';

type Props = Pick<ButtonProps, 'size' | 'disabled'> & {
  title: string;
  tags: string[];
  /** Gives the file's markdown below the title; called only once a format is picked. */
  body: () => string;
};

/**
 * Downloads a memo or shopping list as a markdown file named after its title. Its menu asks how
 * the file keeps the title: as a heading, or as front matter, which has the tags too.
 */
const DownloadButton: FC<Props> = ({ title, tags, body, size, disabled }) => {
  const { t } = useTranslation();
  const menuId = useId();
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);

  const download = (format: MarkdownFormat) => {
    setAnchor(null);
    downloadMarkdown(title, markdownFile({ title, tags }, body(), format));
  };

  return (
    <>
      <Button
        size={size}
        disabled={disabled}
        startIcon={<DownloadOutlinedIcon />}
        aria-haspopup='menu'
        aria-controls={anchor ? menuId : undefined}
        aria-expanded={anchor ? 'true' : undefined}
        onClick={(event) => setAnchor(event.currentTarget)}
      >
        {t('download.button')}
      </Button>
      <Menu id={menuId} anchorEl={anchor} open={anchor !== null} onClose={() => setAnchor(null)}>
        <MenuItem onClick={() => download('heading')}>{t('download.heading')}</MenuItem>
        <MenuItem onClick={() => download('frontMatter')}>{t('download.frontMatter')}</MenuItem>
      </Menu>
    </>
  );
};

export default DownloadButton;
