import { useEffect } from 'react'
import { useTheme } from '@/hooks/useTheme'
import { ThemeToggle } from '@/components/molecules/ThemeToggle/ThemeToggle'
import { PausedView } from '@/components/views/PausedView/PausedView'

/** Every address while ORCA is paused (lib/paused.ts). Loads on its own, without the app's code or any server call. */
export function PausedPage({ since }: { since: string }) {
  const { theme, toggle } = useTheme()

  useEffect(() => {
    document.getElementById('boot')?.remove()
    document.title = 'ORCA is paused'
  }, [])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() === 't' && !e.ctrlKey && !e.metaKey && !e.altKey) toggle()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [toggle])

  return <PausedView since={since} corner={<ThemeToggle theme={theme} onToggle={toggle} />} />
}
