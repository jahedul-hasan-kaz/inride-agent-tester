import { useEffect, useState } from 'react'
import { loadJSON, saveJSON } from '@/lib/storage'

export type ThemePref = 'light' | 'dark' | 'system'

const media = () => window.matchMedia?.('(prefers-color-scheme: dark)')

function apply(pref: ThemePref) {
  const dark = pref === 'dark' || (pref === 'system' && !!media()?.matches)
  document.documentElement.classList.toggle('dark', dark)
}

export function useTheme() {
  const [pref, setPref] = useState<ThemePref>(() => {
    const v = loadJSON<ThemePref>('theme', 'system')
    return v === 'light' || v === 'dark' ? v : 'system'
  })

  useEffect(() => {
    apply(pref)
    saveJSON('theme', pref)
    if (pref !== 'system') return
    const m = media()
    const onChange = () => apply('system')
    m?.addEventListener('change', onChange)
    return () => m?.removeEventListener('change', onChange)
  }, [pref])

  return { pref, setPref }
}
