'use client';

import { useLanguage } from '@/hooks/useLanguage';
import { isSourceFallback } from '@/lib/ml-contract';
import type { MultiLingualString } from '@/types';

/**
 * The visible half of the translation contract: whenever the current language
 * has NO translation and the UI falls back to the German source, this badge
 * says so out loud ("Original from seller") instead of pretending the text is
 * translated. Renders nothing when the slot really is translated or verbatim.
 *
 * `compact` shows a language-neutral "DE" pill (for narrow spec chips) with
 * the full phrase as its tooltip.
 */
export default function SourceBadge({ value, compact = false }: { value: string | MultiLingualString | undefined; compact?: boolean }) {
  const { t, language } = useLanguage();
  if (!isSourceFallback(value, language)) return null;
  const label = t('cars.originalFromSeller');
  return (
    <span className={`source-badge${compact ? ' source-badge-compact' : ''}`} title={label}>
      {compact ? 'DE' : label}
    </span>
  );
}
