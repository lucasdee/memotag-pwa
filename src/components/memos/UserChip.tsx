import type { FC } from 'react';
import { Chip } from '@mui/material';
import { useTranslation } from 'react-i18next';
import PersonOutlinedIcon from '@mui/icons-material/PersonOutlined';
import { userLabel } from '../../utils/format';

type Props = {
  uuid: string;
  username: string;
  displayName: string | null;
  /** The signed-in user's uuid. */
  currentUserUuid: string | undefined;
};

/** A user in a memo's details, such as its author: "You" for the signed-in user. */
const UserChip: FC<Props> = ({ uuid, username, displayName, currentUserUuid }) => {
  const { t } = useTranslation();
  return (
    <Chip
      label={uuid === currentUserUuid ? t('assignees.you') : userLabel({ username, displayName })}
      size='small'
      variant='outlined'
      icon={<PersonOutlinedIcon />}
      sx={{ maxWidth: '100%' }}
    />
  );
};

export default UserChip;
