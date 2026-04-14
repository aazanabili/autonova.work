/**
 * translations.ts (legacy entry point)
 *
 * Re-exports everything from the modular translations directory
 * so that all existing imports of '@/lib/translations' continue
 * to resolve without any changes in consumers.
 */

import { Language } from '@/types';

export { translations } from './translations/index';
export type { Translation } from './translations/index';

/** Display names and flag emojis for the language switcher. */
export const languageNames: Record<Language, { name: string; flag: string }> = {
  en: { name: 'English', flag: '🇬🇧' },
  de: { name: 'Deutsch', flag: '🇩🇪' },
  ar: { name: 'العربية', flag: '🇸🇦' },
};
