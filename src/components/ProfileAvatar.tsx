type ProfileAvatarProps = {
  value: string
  color?: string
  className: string
}

function isDicebearAvatar(value: string): boolean {
  try {
    const url = new URL(value)
    return url.protocol === 'https:'
      && url.hostname === 'api.dicebear.com'
      && /^\/9\.x\/(lorelei|adventurer)\/svg$/.test(url.pathname)
  } catch {
    return false
  }
}

export default function ProfileAvatar({ value, color, className }: ProfileAvatarProps) {
  if (isDicebearAvatar(value)) {
    return <img className={className} src={value} alt="Avatar" loading="lazy" referrerPolicy="no-referrer" />
  }

  return <span className={className} style={color ? { background: color } : undefined}>{value}</span>
}