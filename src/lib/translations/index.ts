/**
 * translations/index.ts
 *
 * Barrel file: re-exports the combined `translations` object and its type.
 * All existing consumers that import from '@/lib/translations' continue to
 * work without any changes.
 */

import { en } from './en';
import { de } from './de';
import { ar } from './ar';
import { Language, Translation } from '@/types';

export type { Translation };

export const translations: Record<Language, Translation> = { en, de, ar };
