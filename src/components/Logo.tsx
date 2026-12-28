import { Dumbbell } from 'lucide-react'

export function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <div className="logo" aria-label="FIT DUO">
      <span className="logo-mark"><Dumbbell size={20} strokeWidth={2.5} /></span>
      {!compact && <span>FIT <strong>DUO</strong></span>}
    </div>
  )
}
