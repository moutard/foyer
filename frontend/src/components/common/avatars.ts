import { AVATAR_KEYS, type AvatarKey } from '@finance/shared';

export const AVATARS: readonly AvatarKey[] = AVATAR_KEYS;

/** Public URL of an avatar image, or undefined when none is set. */
export function avatarUrl(key: string | null | undefined): string | undefined {
  return key ? `/avatar-${key}.png` : undefined;
}
