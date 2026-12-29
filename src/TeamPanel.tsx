import { useCallback, useEffect, useState } from 'react'
import { Check, Copy, Flame, Trophy, Users } from 'lucide-react'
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
  workouts_this_week: number
  total_workouts: number
}
type TeamChallengeMember = {
  profile_id: string
  name: string
  weekly_goal: number
  sessions: number
  minutes: number
  distance_km: number
  walking_km: number
  running_km: number
  strength_sessions: number
  cardio_sessions: number
  outdoor_sessions: number
  session_types: number
}
function getWeekRange(date: Date) {
  const start = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()))
  start.setUTCDate(start.getUTCDate() - ((start.getUTCDay() + 6) % 7))
  const end = new Date(start)
  end.setUTCDate(end.getUTCDate() + 7)
  return { start, end }
}

function useCurrentDate() {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const today = new Date()
    const nextMidnight = Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate() + 1)
    const timer = window.setTimeout(() => setNow(new Date()), Math.max(1000, nextMidnight - Date.now() + 25))
    return () => window.clearTimeout(timer)
  }, [now])
  return now
}

export default function TeamPanel({ profile, userId, mode }: { profile: Profile; userId: string; mode: 'Duelo' | 'Equipo' }) {
  const [group, setGroup] = useState<Group | null>(null)
  const [members, setMembers] = useState<TeamMember[]>([])
  const [challengeMembers, setChallengeMembers] = useState<TeamChallengeMember[]>([])
  const [teamStreak, setTeamStreak] = useState(0)
  const [groupName, setGroupName] = useState('FIT DUO')
  const [inviteCode, setInviteCode] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [copied, setCopied] = useState(false)
  const [challengePeriod, setChallengePeriod] = useState<'Semanal' | 'Mensual'>('Semanal')
  const now = useCurrentDate()
  const weekRange = getWeekRange(now)
  const monthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1))
  const nextMonthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1))
  const periodStart = (challengePeriod === 'Semanal' ? weekRange.start : monthStart).toISOString()
  const periodEnd = (challengePeriod === 'Semanal' ? weekRange.end : nextMonthStart).toISOString()
  const periodId = challengePeriod === 'Semanal' ? periodStart.slice(0, 10) : periodStart.slice(0, 7)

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
      setChallengeMembers([])
      setTeamStreak(0)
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

    const [progressResult, periodResult, streakResult] = await Promise.all([
      supabase.rpc('get_group_progress', { p_group_id: groupId }),
      supabase.rpc('get_fitduo_group_period', { p_group_id: groupId, p_start: periodStart, p_end: periodEnd }),
      supabase.rpc('get_fitduo_team_streak', { p_group_id: groupId }),
    ])
    const failures = [progressResult.error, periodResult.error, streakResult.error].filter(Boolean)
    if (failures.length) setError(failures.map(failure => failure?.message).join(' · '))
    else setError('')
    setMembers((progressResult.data ?? []) as TeamMember[])
    setChallengeMembers(((periodResult.data ?? []) as TeamChallengeMember[]).map(member => ({
      ...member,
      sessions: Number(member.sessions),
      minutes: Number(member.minutes),
      distance_km: Number(member.distance_km),
      walking_km: Number(member.walking_km),
      running_km: Number(member.running_km),
      strength_sessions: Number(member.strength_sessions ?? 0),
      cardio_sessions: Number(member.cardio_sessions ?? 0),
      outdoor_sessions: Number(member.outdoor_sessions ?? 0),
      session_types: Number(member.session_types ?? 0),
    })))
    setTeamStreak(Number(streakResult.data ?? 0))
    setLoading(false)
  }, [userId, periodStart, periodEnd])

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

  const periodLabel = challengePeriod === 'Semanal' ? 'esta semana' : 'este mes'
  const formatMetric = (value: number) => new Intl.NumberFormat('es-ES', { maximumFractionDigits: 1 }).format(value)
  const sessionGoal = Math.max(2, members.reduce((sum, member) => sum + member.weekly_goal, 0) * (challengePeriod === 'Semanal' ? 1 : 4))
  const strengthGoal = Math.max(members.length, Math.ceil(sessionGoal * 0.4))
  const minutesGoal = Math.max(120, sessionGoal * 40)
  const runningGoal = Math.max(3, Math.ceil(sessionGoal * 1.25))
  const walkingGoal = Math.max(4, Math.ceil(sessionGoal * 1.5))
  const distanceGoal = Math.max(8, Math.ceil(sessionGoal * 2))
  const competitivePool = [
    { id: 'sessions', title: 'Quien hace mas sesiones', unit: 'sesiones', value: (member: TeamChallengeMember) => member.sessions },
    { id: 'strength', title: 'Quien completa mas sesiones de fuerza', unit: 'sesiones', value: (member: TeamChallengeMember) => member.strength_sessions },
    { id: 'minutes', title: 'Quien entrena mas tiempo', unit: 'min', value: (member: TeamChallengeMember) => member.minutes },
    { id: 'walking', title: 'Quien anda mas', unit: 'km', value: (member: TeamChallengeMember) => member.walking_km },
    { id: 'running', title: 'Quien corre mas', unit: 'km', value: (member: TeamChallengeMember) => member.running_km },
    { id: 'distance', title: 'Quien recorre mas kilometros', unit: 'km', value: (member: TeamChallengeMember) => member.distance_km },
    { id: 'goal-progress', title: 'Quien cumple mejor su objetivo', unit: '% objetivo', value: (member: TeamChallengeMember) => Math.min(100, member.sessions / Math.max(1, member.weekly_goal) * 100) },
    { id: 'cardio-sessions', title: 'Quien completa mas sesiones de cardio', unit: 'sesiones', value: (member: TeamChallengeMember) => member.cardio_sessions },
    { id: 'outdoor', title: 'Quien entrena mas al aire libre', unit: 'sesiones', value: (member: TeamChallengeMember) => member.outdoor_sessions },
    { id: 'variety', title: 'Quien prueba mas tipos de sesion', unit: 'tipos', value: (member: TeamChallengeMember) => member.session_types },
  ]
  const cooperativePool = [
    { id: 'sessions', title: 'Completad vuestro objetivo de sesiones', unit: 'sesiones', goal: sessionGoal, value: challengeMembers.reduce((sum, member) => sum + member.sessions, 0) },
    { id: 'strength', title: 'Sumad sesiones de fuerza entre todos', unit: 'sesiones', goal: strengthGoal, value: challengeMembers.reduce((sum, member) => sum + member.strength_sessions, 0) },
    { id: 'minutes', title: 'Entrenad tiempo juntos', unit: 'min', goal: minutesGoal, value: challengeMembers.reduce((sum, member) => sum + member.minutes, 0) },
    { id: 'cardio', title: 'Completad sesiones de cardio juntos', unit: 'sesiones', goal: Math.max(members.length, Math.ceil(sessionGoal * 0.4)), value: challengeMembers.reduce((sum, member) => sum + member.cardio_sessions, 0) },
    { id: 'running', title: 'Salid a correr entre todos', unit: 'km', goal: runningGoal, value: challengeMembers.reduce((sum, member) => sum + member.running_km, 0) },
    { id: 'walking', title: 'Recorred kilometros andando', unit: 'km', goal: walkingGoal, value: challengeMembers.reduce((sum, member) => sum + member.walking_km, 0) },
    { id: 'distance', title: 'Sumad kilometros explorando juntos', unit: 'km', goal: distanceGoal, value: challengeMembers.reduce((sum, member) => sum + member.distance_km, 0) },
    { id: 'everyone', title: 'Que cada persona complete una sesion', unit: 'personas', goal: members.length, value: challengeMembers.filter(member => member.sessions > 0).length },
    { id: 'outdoor', title: 'Entrenad al aire libre entre todos', unit: 'sesiones', goal: members.length, value: challengeMembers.reduce((sum, member) => sum + member.outdoor_sessions, 0) },
    { id: 'variety', title: 'Probad varios tipos de entrenamiento', unit: 'tipos', goal: Math.min(4, Math.max(2, members.length + 1)), value: Math.min(4, challengeMembers.reduce((sum, member) => sum + member.session_types, 0)) },
  ]
  const periodNumber = challengePeriod === 'Semanal'
    ? Math.floor(Date.parse(periodId + 'T00:00:00.000Z') / 604800000)
    : Number(periodId.slice(0, 4)) * 12 + Number(periodId.slice(5, 7)) - 1
  const hash = (value: string) => {
    let result = 2166136261
    for (let index = 0; index < value.length; index += 1) result = Math.imul(result ^ value.charCodeAt(index), 16777619)
    return result >>> 0
  }
  const pickChallenges = <T extends { id: string }>(pool: T[], offset: number) => {
    const rank = [...pool].sort((a, b) => hash(String(group?.id) + ':' + a.id) - hash(String(group?.id) + ':' + b.id))
    const first = (((periodNumber + offset) * 3) % rank.length + rank.length) % rank.length
    return [0, 1, 2].map(index => rank[(first + index) % rank.length])
  }
  const competitiveChallenges = pickChallenges(competitivePool, 0)
  const cooperativeChallenges = pickChallenges(cooperativePool, 100)
  const activeThisWeek = members.filter(member => member.workouts_this_week > 0)
  const missingThisWeek = members.filter(member => member.workouts_this_week === 0)
  const allMembersTrained = members.length > 0 && missingThisWeek.length === 0
  const streakMessage = allMembersTrained
    ? `¡Lo estáis haciendo muy bien! Todos habéis entrenado esta semana y la racha conjunta va por ${teamStreak} ${teamStreak === 1 ? 'semana' : 'semanas'}.`
    : teamStreak > 0
      ? `La racha conjunta es de ${teamStreak} ${teamStreak === 1 ? 'semana' : 'semanas'}. Para mantenerla, ${missingThisWeek.map(member => member.name).join(' y ')} aún tiene que entrenar esta semana.`
      : `Cada miembro necesita completar una sesión esta semana para iniciar la racha conjunta. ${activeThisWeek.length ? `${activeThisWeek.map(member => member.name).join(' y ')} ya ha entrenado.` : '¡Podéis empezar hoy!'}`

  if (!supabase || !userId) return <div className="page"><h1>{mode}</h1><p>Configura Supabase para crear o unirte a un grupo.</p></div>
  if (loading) return <div className="page"><h1>{mode}</h1><p>Cargando progreso…</p></div>

  return <div className="page">
    <div className="page-heading">
      <div><span className="eyebrow">FIT DUO</span><h1>{mode}</h1>{group&&<p>{group.name}</p>}</div>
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
        <span>Invita a tu equipo</span>
        <div className="invite-row"><strong>{group.invite_code.toUpperCase()}</strong><button className="icon-button" title="Copiar código" aria-label="Copiar código" onClick={() => void copyInviteCode()}>{copied ? <Check size={18}/> : <Copy size={18}/>}</button></div>
        <button className="secondary-button leave-group-button" disabled={busy} onClick={() => void leaveGroup()}><Users size={16}/>{busy ? 'Procesando…' : 'Salir del equipo'}</button>
      </section>
      {mode==='Duelo'?<>
        <div className="period-filter" role="group" aria-label="Periodo de duelos">{(["Semanal", "Mensual"] as const).map(period => <button type="button" key={period} aria-pressed={challengePeriod === period} className={challengePeriod === period ? "active" : ""} onClick={() => setChallengePeriod(period)}>{period}</button>)}</div>
        <h2>Duelo {challengePeriod.toLowerCase()} competitivo</h2>
        <div className="challenge-grid">
          {competitiveChallenges.map(challenge=>{
            const ranking=challengeMembers.map(member=>({member,value:challenge.value(member)})).sort((a,b)=>b.value-a.value)
            const top=ranking[0]
            const second=ranking[1]
            const tie=Boolean(top&&second&&top.value===second.value)
            const message=!top||top.value===0
              ? `¡Aún queda ${periodLabel} para tomar ventaja! Registra una sesión y empieza el duelo.`
              : tie
                ? `¡Empate! ${ranking.filter(item=>item.value===top.value).map(item=>item.member.name).join(' y ')} están igualados. La próxima sesión puede decidirlo.`
                : top.member.profile_id===profile.id
                  ? `Vas en cabeza con ${formatMetric(top.value)} ${challenge.unit}. ¡Lo estás haciendo muy bien! El resto aún puede alcanzarte.`
                  : `${top.member.name} te va ganando por ${formatMetric(top.value-(second?.value??0))} ${challenge.unit}. ¡Aún puedes remontar!`
            const maxValue=Math.max(1,...ranking.map(item=>item.value))
            return <article className="challenge-card" key={challenge.id}>
              <div className="challenge-head"><Flame size={18}/><span>Reto que cambia cada {challengePeriod === 'Semanal' ? 'semana' : 'mes'}</span></div>
              <h3>{challenge.title}</h3>
              {ranking.map(({member,value})=><div className="group-score-row" key={member.profile_id}><div><span>{member.name}</span><strong>{formatMetric(value)} {challenge.unit}</strong></div><div className="challenge-progress"><span style={{width:`${value/maxValue*100}%`}}/></div></div>)}
              <p>{message}</p>
            </article>
          })}
        </div>
        <h2>Retos en equipo {periodLabel}</h2>
        <div className="challenge-grid">
          {cooperativeChallenges.map(challenge=>{
            const progress=Math.min(100,challenge.value/challenge.goal*100)
            const remaining=Math.max(0,challenge.goal-challenge.value)
            const message=challenge.value>=challenge.goal
              ? `¡Reto completado! Lo habéis conseguido ${periodLabel}. ¡Sois un equipazo!`
              : challenge.value===0
                ? `Cada sesión suma. ¡Podéis empezar el reto ${periodLabel}!`
                : progress>=60
                  ? `Lo estáis haciendo muy bien: os quedan ${formatMetric(remaining)} ${challenge.unit}. ¡Ya queda menos!`
                  : `Lleváis ${formatMetric(challenge.value)} de ${challenge.goal} ${challenge.unit}. ¡Aún podéis llegar ${periodLabel}!`
            return <article className="challenge-card" key={challenge.id}>
              <div className="challenge-head"><Trophy size={18}/><span>En equipo</span></div>
              <h3>{challenge.title}</h3>
              <strong>{formatMetric(challenge.value)} / {challenge.goal} {challenge.unit}</strong>
              <div className="challenge-progress"><span style={{width:`${progress}%`}}/></div>
              <p>{message}</p>
            </article>
          })}
        </div>
        <p className="team-privacy">Los retos usan solo sesiones, duración y distancia; tus notas y detalles privados no se comparten.</p>
      </>:<>
        <section className="card team-streak-card">
          <div className="team-streak-icon"><Flame size={22}/></div>
          <div><span className="eyebrow">Racha semanal conjunta</span><h2>{teamStreak} {teamStreak===1?'semana':'semanas'}</h2><p>{streakMessage}</p></div>
        </section>
        <div className="duel-grid">{members.map(member => <article className="duel-card" key={member.profile_id}>
          <ProfileAvatar value={member.avatar} className="avatar" />
          <h2>{member.name}</h2>
          <strong>{member.workouts_this_week} / {member.weekly_goal}</strong>
          <p>sesiones esta semana</p>
          <p>{member.total_workouts} sesiones · {member.xp} XP</p>
        </article>)}</div>
        <p className="team-privacy">La racha aumenta solo cuando todos los miembros entrenan al menos una vez en la semana. Los entrenamientos y sus notas siguen siendo privados.</p>
      </>}
    </>}
  </div>
}

function normalizeInviteCode(value: string) {
  return value.trim().replace(/[\s-]/g, '').toUpperCase()
}
