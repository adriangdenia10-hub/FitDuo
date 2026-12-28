import { useCallback, useEffect, useState } from 'react'
import { Check, Copy, Users } from 'lucide-react'
import ProfileAvatar from './components/ProfileAvatar'
import type { Profile } from './db'
import { supabase } from './supabase'

type Group = { id: string; name: string; invite_code: string }
type TeamMember = {
  profile_id: string
  name: string
  avatar: string
  weekly_goal: number
  xp: number
  streak: number
  workouts_this_week: number
  total_workouts: number
}

export default function TeamPanel({ profile, userId }: { profile: Profile; userId: string }) {
  const [group, setGroup] = useState<Group | null>(null)
  const [members, setMembers] = useState<TeamMember[]>([])
  const [groupName, setGroupName] = useState('FIT DUO')
  const [inviteCode, setInviteCode] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [copied, setCopied] = useState(false)

  const loadGroup = useCallback(async () => {
    if (!supabase || !userId) return
    const membershipResult = await supabase
      .from('fitduo_members')
      .select('group_id')
      .eq('user_id', userId)
      .limit(1)
    if (membershipResult.error) {
      setError(membershipResult.error.message)
      setLoading(false)
      return
    }
    const groupId = membershipResult.data?.[0]?.group_id
    if (!groupId) {
      setGroup(null)
      setMembers([])
      setLoading(false)
      return
    }

    const groupResult = await supabase
      .from('fitduo_groups')
      .select('id,name,invite_code')
      .eq('id', groupId)
      .single()
    if (groupResult.error) {
      setError(groupResult.error.message)
      setLoading(false)
      return
    }
    setGroup(groupResult.data as Group)

    const progressResult = await supabase.rpc('get_group_progress', { p_group_id: groupId })
    if (progressResult.error) setError(progressResult.error.message)
    else setMembers((progressResult.data ?? []) as TeamMember[])
    setLoading(false)
  }, [userId])

  useEffect(() => {
    void Promise.resolve().then(loadGroup)
  }, [loadGroup])

  async function submitGroup(action: 'create' | 'join') {
    if (!supabase) return
    setBusy(true)
    setError('')
    const result = action === 'create'
      ? await supabase.rpc('create_fitduo_group', { p_name: groupName, p_profile_id: profile.id })
      : await supabase.rpc('join_fitduo_group', { p_invite_code: normalizeInviteCode(inviteCode), p_profile_id: profile.id })
    if (result.error) setError(result.error.message)
    else {
      setInviteCode('')
      await loadGroup()
    }
    setBusy(false)
  }

  async function leaveGroup() {
    if (!supabase || !group) return
    if (!window.confirm('¿Quieres salir de este equipo? Tu perfil y entrenamientos no se borrarán.')) return
    setBusy(true)
    setError('')
    const { error: leaveError } = await supabase.rpc('leave_fitduo_group', { p_group_id: group.id })
    if (leaveError) {
      setError('No se pudo salir del equipo. Inténtalo de nuevo.')
    } else {
      setGroup(null)
      setMembers([])
      await loadGroup()
    }
    setBusy(false)
  }

  async function copyInviteCode() {
    if (!group) return
    await navigator.clipboard.writeText(group.invite_code)
    setCopied(true)
    window.setTimeout(() => setCopied(false), 1600)
  }

  if (!supabase || !userId) return <div className="page"><h1>Equipo</h1><p>Configura Supabase para crear o unirte a un grupo.</p></div>
  if (loading) return <div className="page"><h1>Equipo</h1><p>Cargando progreso…</p></div>

  return <div className="page">
    <div className="page-heading">
      <div><span className="eyebrow">FIT DUO</span><h1>{group?.name ?? 'Equipo'}</h1></div>
    </div>
    {error && <p className="auth-error" role="alert">{error}</p>}
    {!group ? <div className="content-grid">
      <form className="card form-card" onSubmit={event => { event.preventDefault(); void submitGroup('create') }}>
        <h2>Crear grupo</h2>
        <label>Nombre del grupo<input value={groupName} maxLength={40} onChange={event => setGroupName(event.target.value)} /></label>
        <button className="primary-button" disabled={busy}><Users size={18}/>{busy ? 'Procesando…' : 'Crear grupo'}</button>
      </form>
      <form className="card form-card" onSubmit={event => { event.preventDefault(); void submitGroup('join') }}>
        <h2>Unirme a un grupo</h2>
        <label>Código de invitación<input value={inviteCode} maxLength={32} autoCapitalize="characters" onChange={event => setInviteCode(event.target.value)} /></label>
        <button className="primary-button" disabled={busy || normalizeInviteCode(inviteCode).length < 8 || normalizeInviteCode(inviteCode).length > 24}><Users size={18}/>{busy ? 'Procesando…' : 'Unirme'}</button>
      </form>
    </div> : <>
      <section className="card team-card">
        <span>Invita a tus amigos</span>
        <div className="invite-row"><strong>{group.invite_code.toUpperCase()}</strong><button className="icon-button" title="Copiar código" aria-label="Copiar código" onClick={() => void copyInviteCode()}>{copied ? <Check size={18}/> : <Copy size={18}/>}</button></div>
        <button className="secondary-button leave-group-button" disabled={busy} onClick={() => void leaveGroup()}><Users size={16}/>{busy ? 'Procesando…' : 'Salir del equipo'}</button>
      </section>
      <div className="duel-grid">{members.map(member => <article className="duel-card" key={member.profile_id}>
        <ProfileAvatar value={member.avatar} className="avatar" />
        <h2>{member.name}</h2>
        <strong>{member.workouts_this_week} / {member.weekly_goal}</strong>
        <p>sesiones esta semana</p>
        <p>{member.total_workouts} sesiones · {member.xp} XP · racha {member.streak}</p>
      </article>)}</div>
      <p className="team-privacy">El grupo solo ve estadísticas; los entrenamientos y sus notas siguen siendo privados.</p>
    </>}
  </div>
}

function normalizeInviteCode(value: string) {
  return value.trim().replace(/[\s-]/g, '').toUpperCase()
}
