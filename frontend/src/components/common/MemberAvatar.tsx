import { Avatar, Tooltip } from 'antd';
import { UserOutlined } from '@ant-design/icons';
import { avatarUrl } from './avatars';

interface MemberAvatarProps {
  avatar?: string | null;
  firstName?: string;
  lastName?: string;
  size?: number | 'small' | 'default' | 'large';
  /** Show the member's full name on hover. */
  showTooltip?: boolean;
}

/** A family member's avatar: the chosen illustration, or their initials as a fallback. */
export function MemberAvatar({
  avatar,
  firstName,
  lastName,
  size = 'default',
  showTooltip = false,
}: MemberAvatarProps) {
  const src = avatarUrl(avatar);
  const initials = `${firstName?.[0] ?? ''}${lastName?.[0] ?? ''}`.toUpperCase();
  const avatarNode = src ? (
    <Avatar src={src} size={size} />
  ) : (
    <Avatar size={size} icon={initials ? undefined : <UserOutlined />}>
      {initials || null}
    </Avatar>
  );

  const name = `${firstName ?? ''} ${lastName ?? ''}`.trim();
  if (!showTooltip || !name) {
    return avatarNode;
  }

  return (
    <Tooltip title={name}>
      <span style={{ display: 'inline-flex', lineHeight: 0 }}>{avatarNode}</span>
    </Tooltip>
  );
}
