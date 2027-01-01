import { createContext, useContext } from 'react'
import type { Config } from '../types'

export interface Draft {
  config: Config
  setConfig: (c: Config) => void
}

export const DraftContext = createContext<Draft | null>(null)

export function useDraft(): Draft {
  const draft = useContext(DraftContext)
  if (!draft) throw new Error('useDraft phải nằm trong DraftProvider')
  return draft
}
