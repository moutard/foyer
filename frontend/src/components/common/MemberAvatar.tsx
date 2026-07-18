import { Avatar } from 'antd';
import { UserOutlined } from '@ant-design/icons';
import { avatarUrl } from './avatars';

interface MemberAvatarProps {
  avatar?: string | null;
  firstName?: string;
  lastName?: string;
  size?: number | 'small' | 'default' | 'large';
}

/** A family member's avatar: the chosen illustration, or their initials as a fallback. */
export function MemberAvatar({ avatar, firstName, lastName, size = 'default' }: MemberAvatarProps) {
  const src = avatarUrl(avatar);
  if (src) {
    return <Avatar src={src} size={size} />;
  }
  const initials = `${firstName?.[0] ?? ''}${lastName?.[0] ?? ''}`.toUpperCase();
  return (
    <Avatar size={size} icon={initials ? undefined : <UserOutlined />}>
      {initials || null}
    </Avatar>
  );
}
