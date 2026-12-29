export function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <div className="logo" aria-label="FIT DUO">
      <span className="logo-mark"><img src={`${import.meta.env.BASE_URL}favicon.svg`} alt="" /></span>
      {!compact && <span>FIT <strong>DUO</strong></span>}
    </div>
  )
}
