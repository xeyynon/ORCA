import type { RiskLevel } from '@/api/types'
import { riskTone } from '@/lib/risk'
import { Badge } from '../../atoms/Badge/Badge'

type Props = { level: RiskLevel }

/** Risk is its word, plus a shape for CRITICAL and HIGH only (Badge and lib/signal.ts): status is never colour alone. */
export function RiskBadge({ level }: Props) {
  // Space kept for the mark on every tier, so HIGH and MEDIUM start at the same x in a table column (17 px apart before).
  return <Badge tone={riskTone(level)} reserveMark>{level}</Badge>
}
