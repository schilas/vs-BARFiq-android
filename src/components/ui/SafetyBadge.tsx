// We display one unmistakable icon + text badge for every food item's recursive safety verdict.
import { AlertTriangle, Info, OctagonX, ShieldCheck } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { EligibilityResult, EligibilityStatus } from '../../types/domain';

interface SafetyBadgeProps {
  status: EligibilityStatus;
  result?: EligibilityResult;
  showTrace?: boolean;
}

const STYLE_MAP: Record<EligibilityStatus, { bg: string; fg: string }> = {
  SUITABLE: { bg: 'var(--safety-suitable-bg)', fg: 'var(--safety-suitable-fg)' },
  PREFERENCE_ONLY: { bg: 'var(--safety-pref-bg)', fg: 'var(--safety-pref-fg)' },
  CANNOT_VERIFY: { bg: 'var(--safety-verify-bg)', fg: 'var(--safety-verify-fg)' },
  FORBIDDEN: { bg: 'var(--safety-forbidden-bg)', fg: 'var(--safety-forbidden-fg)' },
};

export function SafetyBadge({ status, result, showTrace = false }: SafetyBadgeProps) {
  const { t } = useTranslation();
  const palette = STYLE_MAP[status];

  const Icon =
    status === 'SUITABLE'
      ? ShieldCheck
      : status === 'PREFERENCE_ONLY'
        ? Info
        : status === 'CANNOT_VERIFY'
          ? AlertTriangle
          : OctagonX;

  return (
    <div className="inline-flex flex-col gap-1">
      <span
        className="inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-semibold tracking-wide"
        style={{ backgroundColor: palette.bg, color: palette.fg }}
        role="status"
      >
        <Icon size={15} strokeWidth={2} aria-hidden="true" />
        <span>{t(`safety.${status}`)}</span>
      </span>

      {showTrace && result && result.conflicts.length > 0 && (
        <ul className="m-0 list-disc pl-4 text-xs" style={{ color: 'var(--text-secondary)' }}>
          {result.conflicts.slice(0, 3).map((conflict, idx) => (
            <li key={`${conflict.reasonCode}-${idx}`}>
              {conflict.tracePath.join(' > ')}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
