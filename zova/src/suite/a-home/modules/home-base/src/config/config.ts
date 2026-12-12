import type { ZovaSys } from 'zova';

// Keep the avatar URL identical in the SSR renderer and the bundled dev client.
import AvatarUser from '../../assets/img/avatar_user.png?inline';

export const config = (_sys: ZovaSys) => {
  return {
    avatar: {
      empty: AvatarUser,
    },
  };
};
