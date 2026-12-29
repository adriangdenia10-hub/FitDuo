import { useEffect, useState } from 'react'
import { Check, Target, Trophy } from 'lucide-react'
import { getAchievementProgress, getMonthlyChallenges, getWeeklyChallenges, type ProgressItem } from '../rewardLogic'
import type { Profile, Workout } from '../db'

const rewardFilters = ['Todas', 'Niveles', 'Sesiones', 'Especialidades', 'Distancia', 'Ritmo', 'Constancia']
const challengeFilters = ['Todos', 'Pendientes', 'Completados']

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

function ProgressGrid({ items, rewards }: { items: ProgressItem[]; rewards: boolean }) {
  if (!items.length) return <p className="empty-progress">No hay logros en este filtro.</p>

  return <div className={rewards ? 'rewards-grid progress-grid' : 'challenge-grid progress-grid'}>
    {items.map(progress => <article key={progress.id} className={`${rewards ? 'reward-card' : 'challenge-card'} progress-card${progress.unlocked ? ' is-complete' : ''}`}>
      <div className="progress-card-top">
        <span className="progress-icon" aria-hidden="true">{progress.icon}</span>
        <span className="progress-xp">{progress.unlocked ? <><Check size={15}/> Completado</> : `+${progress.rewardXp} XP`}</span>
      </div>
      <small className="progress-category">{progress.category}</small>
      <h2>{progress.title}</h2>
      <p>{progress.description}</p>
      <div className="challenge-progress" role="progressbar" aria-label={progress.title} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress.progressPercent)}>
        <span style={{ width: `${progress.progressPercent}%` }}/>
      </div>
      <div className="progress-card-footer"><span>{progress.progressLabel}</span><strong>{progress.unlocked ? `+${progress.rewardXp} XP` : `${Math.round(progress.progressPercent)}%`}</strong></div>
    </article>)}
  </div>
}

export function RewardsProgress({ workouts, xp }: { workouts: Workout[]; xp: number }) {
  const [filter, setFilter] = useState('Todas')
  const progress = getAchievementProgress(workouts, xp)
  const completed = progress.filter(item => item.unlocked).length
  const visible = progress
    .filter(item => filter === 'Todas' || item.category === filter)
    .sort((a, b) => Number(b.unlocked) - Number(a.unlocked) || b.progressPercent - a.progressPercent || a.target - b.target)

  return <div className="page">
    <div className="page-heading"><div><span className="eyebrow">Recompensas</span><h1>Tu colección</h1><p>{completed} de {progress.length} logros completados · {xp.toLocaleString('es-ES')} XP</p></div></div>
    <div className="routine-toolbar progress-filters" role="group" aria-label="Filtrar recompensas">
      {rewardFilters.map(item => <button type="button" key={item} aria-pressed={filter === item} className={filter === item ? 'active' : ''} onClick={() => setFilter(item)}>{item}</button>)}
    </div>
    <ProgressGrid items={visible} rewards/>
  </div>
}

export function ChallengesProgress({ workouts, profile }: { workouts: Workout[]; profile: Pick<Profile, 'weeklyGoal' | 'level'> }) {
  const [filter, setFilter] = useState('Todos')
  const [period, setPeriod] = useState<'Semanal' | 'Mensual'>('Semanal')
  const now = useCurrentDate()
  const progress = period === 'Semanal'
    ? getWeeklyChallenges(workouts, now, profile.weeklyGoal, profile.level)
    : getMonthlyChallenges(workouts, now, profile.weeklyGoal, profile.level)
  const completed = progress.filter(item => item.unlocked).length
  const visible = progress.filter(item => filter === 'Todos' || (filter === 'Completados' ? item.unlocked : !item.unlocked))
  const periodTitle = period === 'Semanal' ? 'Esta semana' : now.toLocaleDateString('es-ES', { month: 'long', year: 'numeric' })

  return <div className="page">
    <div className="page-heading"><div><span className="eyebrow">{period==='Semanal'?'Retos semanales':'Retos mensuales'}</span><h1>{periodTitle}</h1><p>{completed} de {progress.length} retos completados</p></div></div>
    <div className="period-filter" role="group" aria-label="Período de los retos">{(['Semanal', 'Mensual'] as const).map(option=><button type="button" key={option} aria-pressed={period===option} className={period===option?'active':''} onClick={()=>setPeriod(option)}>{option}</button>)}</div>
    <div className="routine-toolbar progress-filters" role="group" aria-label="Filtrar retos">
      {challengeFilters.map(item => <button type="button" key={item} aria-pressed={filter === item} className={filter === item ? 'active' : ''} onClick={() => setFilter(item)}>{item}</button>)}
    </div>
    {progress.every(item => item.unlocked) && <section className="weekly-complete"><Trophy size={22}/><div><b>{period==='Semanal'?'Semana completada':'Mes completado'}</b><span>{period==='Semanal'?'Todos los retos están listos. La próxima semana habrá nuevos objetivos.':'Todos los retos están listos. El próximo mes llegarán nuevos objetivos.'}</span></div><Target size={20}/></section>}
    <ProgressGrid items={visible} rewards={false}/>
  </div>
}
