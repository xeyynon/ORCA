import { useEffect } from 'react'
import { useStatus } from '@/hooks/useStatus'
import { useTheme } from '@/hooks/useTheme'
import { StatusView } from '@/components/views/StatusView/StatusView'


/** /status: open to anyone, no sign-in. Fetches and passes data down; the view only draws. */
export function StatusPage() {
  const { theme, toggle } = useTheme()
  const { reach, busy, waitSeconds, refresh, triedAt } = useStatus()

  useEffect(() => {
    document.getElementById('boot')?.remove()
    document.title = 'ORCA system status'
  }, [])

  return <StatusView reach={reach} triedAt={triedAt} busy={busy} waitSeconds={waitSeconds} onRefresh={refresh} theme={theme} onToggleTheme={toggle} />
}
