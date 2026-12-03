import type { RiskLevel } from '@/api/types'
import { riskTone } from '@/lib/risk'
import { Badge } from '../../atoms/Badge/Badge'

type Props = { level: RiskLevel }

/** Risk is its word, plus a shape for CRITICAL and HIGH only (Badge and lib/signal.ts): status is never colour alone. */
export function RiskBadge({ level }: Props) {
  return <Badge tone={riskTone(level)}>{level}</Badge>
}
