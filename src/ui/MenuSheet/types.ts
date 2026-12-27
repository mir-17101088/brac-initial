import type { Lang } from '../../i18n/index.ts';

/** The theme preference (§10.1): `system` follows the device. */
export type ThemePref = 'system' | 'light' | 'dark';

/** The signed-in user as the shell shows them (avatar initials, name, PIN, role). */
export interface ShellUser {
  name: string;
  /** One or two letters for the avatar square. */
  initials: string;
  pin: string;
  /** Designation (পদবি). */
  role: string;
}

export interface MenuItem {
  key: string;
  label: string;
  href: string;
}

export type { Lang };
