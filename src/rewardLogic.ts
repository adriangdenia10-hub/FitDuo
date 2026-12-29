import type { Profile, Workout } from './db'

export type ProgressItem = {
  id: string
  title: string
  description: string
  category: string
  icon: string
  current: number
  target: number
  unit: string
  rewardXp: number
  progressPercent: number
  unlocked: boolean
  progressLabel: string
}

export type LevelInfo = { name: Profile['level']; minXp: number; rewardXp: number; icon: string }

export const levels: LevelInfo[] = [
  { name: 'Principiante', minXp: 0, rewardXp: 0, icon: '🌱' },
  { name: 'Explorador', minXp: 500, rewardXp: 100, icon: '🧭' },
  { name: 'Aventurero', minXp: 1500, rewardXp: 200, icon: '🥾' },
  { name: 'Avanzado', minXp: 3000, rewardXp: 400, icon: '⚡' },
  { name: 'Experto', minXp: 6000, rewardXp: 800, icon: '🔥' },
  { name: 'Élite', minXp: 12000, rewardXp: 1500, icon: '🏆' },
  { name: 'Leyenda', minXp: 24000, rewardXp: 3000, icon: '👑' },
]

const workoutTypes: Workout['type'][] = ['Fuerza', 'Cardio', 'Movilidad', 'Recuperación', 'Deporte']
const sessionMilestones = [
  { target: 1, xp: 50 }, { target: 5, xp: 80 }, { target: 10, xp: 110 },
  { target: 15, xp: 140 }, { target: 20, xp: 180 }, { target: 25, xp: 240 },
  { target: 50, xp: 450 }, { target: 100, xp: 900 }, { target: 200, xp: 1800 },
  { target: 500, xp: 4000 },
]
const typeMilestones = [
  { target: 1, xp: 50 }, { target: 5, xp: 100 }, { target: 10, xp: 175 },
  { target: 25, xp: 350 }, { target: 50, xp: 700 },
]
const distanceMilestones = [
  { target: 1, xp: 70 }, { target: 3, xp: 110 }, { target: 5, xp: 180 },
  { target: 10, xp: 350 },
]
const totalDistanceMilestones = [
  { target: 10, xp: 100 }, { target: 50, xp: 250 }, { target: 100, xp: 500 },
  { target: 250, xp: 1000 }, { target: 500, xp: 2000 }, { target: 1000, xp: 4000 },
]

function normalizedSubtype(workout: Workout): string {
  return workout.subtype.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
}

function isWalking(workout: Workout): boolean {
  const subtype = normalizedSubtype(workout)
  return subtype.includes('caminar') || subtype.includes('walking')
}

function isRunning(workout: Workout): boolean {
  const subtype = normalizedSubtype(workout)
  return subtype.includes('correr') || subtype.includes('running')
}

function completed(workouts: Workout[]): Workout[] {
  return workouts.filter(workout => workout.completed)
}

function fullMonthsBetween(from: Date, to: Date): number {
  let months = (to.getUTCFullYear() - from.getUTCFullYear()) * 12 + to.getUTCMonth() - from.getUTCMonth()
  if (to.getUTCDate() < from.getUTCDate()) months -= 1
  return Math.max(0, months)
}

function weekId(date: Date): string {
  const monday = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()))
  monday.setUTCDate(monday.getUTCDate() - ((monday.getUTCDay() + 6) % 7))
  return monday.toISOString().slice(0, 10)
}

function previousWeek(week: string): string {
  const date = new Date(`${week}T00:00:00.000Z`)
  date.setUTCDate(date.getUTCDate() - 7)
  return date.toISOString().slice(0, 10)
}

export function getWeeklyStreak(workouts: Workout[], now = new Date()): number {
  const activeWeeks = new Set(completed(workouts).map(workout => weekId(new Date(workout.date))))
  let cursor = weekId(now)
  // Keep the last streak visible until the current week ends, so there is time
  // to log this week's workout before the streak resets.
  if (!activeWeeks.has(cursor)) cursor = previousWeek(cursor)

  let streak = 0
  while (activeWeeks.has(cursor)) {
    streak += 1
    cursor = previousWeek(cursor)
  }
  return streak
}

function item(
  id: string,
  title: string,
  description: string,
  category: string,
  icon: string,
  current: number,
  target: number,
  unit: string,
  rewardXp: number,
  unlocked = current >= target,
  progressPercent = target > 0 ? Math.min(100, current / target * 100) : 0,
  progressLabel = `${Math.floor(current)} / ${target} ${unit}`,
): ProgressItem {
  return { id, title, description, category, icon, current, target, unit, rewardXp, progressPercent, unlocked, progressLabel }
}

export function getLevelForXp(xp: number): Profile['level'] {
  return [...levels].reverse().find(level => xp >= level.minXp)?.name ?? 'Principiante'
}

export function getAchievementProgress(workouts: Workout[], xp: number, now = new Date()): ProgressItem[] {
  const sessions = completed(workouts)
  const achievements: ProgressItem[] = []
  const counts = new Map(workoutTypes.map(type => [type, sessions.filter(workout => workout.type === type).length]))

  for (const level of levels.slice(1)) {
    achievements.push(item(
      `level-${level.name}`, `Nivel ${level.name}`, `Alcanza ${level.minXp.toLocaleString('es-ES')} XP para subir de nivel.`,
      'Niveles', level.icon, xp, level.minXp, 'XP', level.rewardXp,
      xp >= level.minXp, Math.min(100, xp / level.minXp * 100), `${xp.toLocaleString('es-ES')} / ${level.minXp.toLocaleString('es-ES')} XP`,
    ))
  }

  for (const milestone of sessionMilestones) {
    achievements.push(item(
      `sessions-${milestone.target}`, `${milestone.target} ${milestone.target === 1 ? 'sesión' : 'sesiones'}`,
      `Completa ${milestone.target} entrenamientos registrados.`, 'Sesiones', milestone.target >= 100 ? '🏅' : '⚡',
      sessions.length, milestone.target, 'sesiones', milestone.xp,
    ))
  }

  for (const type of workoutTypes) {
    const count = counts.get(type) ?? 0
    for (const milestone of typeMilestones) {
      achievements.push(item(
        `type-${type}-${milestone.target}`, `${milestone.target} sesiones de ${type.toLowerCase()}`,
        `Acumula ${milestone.target} sesiones de ${type.toLowerCase()}.`, 'Especialidades',
        type === 'Fuerza' ? '💪' : type === 'Cardio' ? '🏃' : type === 'Movilidad' ? '🧘' : type === 'Recuperación' ? '🌿' : '🥇',
        count, milestone.target, 'sesiones', milestone.xp,
      ))
    }
  }

  const typesDone = workoutTypes.filter(type => (counts.get(type) ?? 0) > 0).length
  achievements.push(item('all-types', 'Atleta todoterreno', 'Completa al menos una sesión de cada tipo.', 'Especialidades', '🌈', typesDone, workoutTypes.length, 'tipos', 350))

  const walking = sessions.filter(isWalking)
  const running = sessions.filter(isRunning)
  const walkingTotal = walking.reduce((total, workout) => total + (workout.distanceKm ?? 0), 0)
  const runningTotal = running.reduce((total, workout) => total + (workout.distanceKm ?? 0), 0)
  const allDistance = sessions.reduce((total, workout) => total + (workout.distanceKm ?? 0), 0)

  for (const [kind, data, icon, label] of [
    ['walk', walking, '🚶', 'andando'], ['run', running, '🏃', 'corriendo'],
  ] as const) {
    const bestSession = Math.max(0, ...data.map(workout => workout.distanceKm ?? 0))
    for (const milestone of distanceMilestones) {
      achievements.push(item(
        `${kind}-single-${milestone.target}`, `${milestone.target} km ${label} en una sesión`,
        `Completa ${milestone.target} km ${label} en un solo entrenamiento.`, 'Distancia', icon,
        bestSession, milestone.target, 'km', milestone.xp,
      ))
    }
  }

  for (const [kind, total, icon, label] of [
    ['walk-total', walkingTotal, '🚶', 'andando'], ['run-total', runningTotal, '🏃', 'corriendo'], ['distance-total', allDistance, '🗺️', 'en total'],
  ] as const) {
    for (const milestone of totalDistanceMilestones) {
      achievements.push(item(
        `${kind}-${milestone.target}`, `${milestone.target} km ${label}`,
        `Suma ${milestone.target} km ${label} en tus entrenamientos.`, 'Distancia', icon,
        total, milestone.target, 'km', milestone.xp,
      ))
    }
  }

  const fastestPace = Math.min(Infinity, ...running.map(workout => workout.distanceKm && workout.distanceKm > 0
    ? workout.durationMinutes / workout.distanceKm
    : Infinity))
  for (const [target, xpReward] of [[7, 120], [6, 180], [5, 300], [4, 600]] as const) {
    const hasPace = Number.isFinite(fastestPace)
    const unlocked = hasPace && fastestPace <= target
    const percent = hasPace ? Math.min(100, target / fastestPace * 100) : 0
    achievements.push(item(
      `pace-${target}`, `Ritmo de ${target} min/km`, `Corre una sesión a ${target} min/km o más rápido.`,
      'Ritmo', '⏱️', hasPace ? fastestPace : 0, target, 'min/km', xpReward, unlocked, percent,
      hasPace ? `${fastestPace.toFixed(2)} min/km · objetivo ${target}` : `Sin ritmo registrado · objetivo ${target} min/km`,
    ))
  }

  const firstSession = sessions.map(workout => new Date(workout.date)).sort((a, b) => a.getTime() - b.getTime())[0]
  const months = firstSession ? fullMonthsBetween(firstSession, now) : 0
  for (const target of [1, 2, 3, 6, 12, 24, 36, 48, 60]) {
    const title = target < 12 ? `${target} ${target === 1 ? 'mes' : 'meses'} entrenando` : `${target / 12} ${target === 12 ? 'año' : 'años'} entrenando`
    const reward = target <= 3 ? 100 * target : target <= 12 ? target * 100 : target * 150
    achievements.push(item(
      `training-months-${target}`, title, `Mantén tu historial durante ${title}.`, 'Constancia',
      target >= 12 ? '🎂' : '📅', months, target, 'meses', reward,
    ))
  }

  const streak = getWeeklyStreak(sessions, now)
  for (const [target, xpReward] of [[1, 50], [2, 80], [4, 150], [8, 300], [12, 450], [26, 900], [52, 1800]] as const) {
    achievements.push(item(
      `weekly-streak-${target}`, `${target} ${target === 1 ? 'semana' : 'semanas'} de constancia`,
      `Completa al menos un entrenamiento por semana durante ${target} ${target === 1 ? 'semana' : 'semanas'} consecutivas.`, 'Constancia', '🔥',
      streak, target, 'semanas', xpReward,
    ))
  }

  return achievements
}

export function getWeeklyChallenges(workouts: Workout[], now = new Date()): ProgressItem[] {
  const monday = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()))
  const weekday = (monday.getUTCDay() + 6) % 7
  monday.setUTCDate(monday.getUTCDate() - weekday)
  const weekId = monday.toISOString().slice(0, 10)
  const nextMonday = new Date(monday)
  nextMonday.setUTCDate(nextMonday.getUTCDate() + 7)
  const weekWorkouts = completed(workouts).filter(workout => {
    const date = new Date(workout.date)
    return date >= monday && date < nextMonday
  })
  const types = new Set(weekWorkouts.map(workout => workout.type)).size
  const strength = weekWorkouts.filter(workout => workout.type === 'Fuerza').length
  const cardio = weekWorkouts.filter(workout => workout.type === 'Cardio').length
  const distance = weekWorkouts.reduce((total, workout) => total + (workout.distanceKm ?? 0), 0)
  const minutes = weekWorkouts.reduce((total, workout) => total + workout.durationMinutes, 0)

  return [
    item(`weekly-${weekId}-3`, 'Calienta motores', 'Registra 3 sesiones esta semana.', 'Semanal', '⚡', weekWorkouts.length, 3, 'sesiones', 120),
    item(`weekly-${weekId}-5`, 'Semana imparable', 'Registra 5 sesiones esta semana.', 'Semanal', '🚀', weekWorkouts.length, 5, 'sesiones', 220),
    item(`weekly-${weekId}-strength`, 'Fuerza constante', 'Completa 2 sesiones de fuerza.', 'Semanal', '💪', strength, 2, 'sesiones', 150),
    item(`weekly-${weekId}-cardio`, 'Pulso activo', 'Completa 2 sesiones de cardio.', 'Semanal', '🏃', cardio, 2, 'sesiones', 150),
    item(`weekly-${weekId}-variety`, 'Cambia de ritmo', 'Entrena 3 tipos diferentes.', 'Semanal', '🌈', types, 3, 'tipos', 180),
    item(`weekly-${weekId}-distance`, 'Kilómetros de sobra', 'Acumula 10 km esta semana.', 'Semanal', '🗺️', distance, 10, 'km', 180),
    item(`weekly-${weekId}-minutes`, 'Una hora para ti', 'Entrena 180 minutos esta semana.', 'Semanal', '⏱️', minutes, 180, 'min', 180),
  ]
}

export function getMonthlyChallenges(workouts: Workout[], now = new Date()): ProgressItem[] {
  const monthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1))
  const nextMonthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1))
  const monthId = monthStart.toISOString().slice(0, 7)
  const monthWorkouts = completed(workouts).filter(workout => {
    const date = new Date(workout.date)
    return date >= monthStart && date < nextMonthStart
  })
  const types = new Set(monthWorkouts.map(workout => workout.type)).size
  const strength = monthWorkouts.filter(workout => workout.type === 'Fuerza').length
  const cardio = monthWorkouts.filter(workout => workout.type === 'Cardio').length
  const distance = monthWorkouts.reduce((total, workout) => total + (workout.distanceKm ?? 0), 0)
  const minutes = monthWorkouts.reduce((total, workout) => total + workout.durationMinutes, 0)

  return [
    item(`monthly-${monthId}-12`, 'Doce sesiones', 'Registra 12 sesiones durante este mes.', 'Mensual', '⚡', monthWorkouts.length, 12, 'sesiones', 300),
    item(`monthly-${monthId}-20`, 'Veinte sesiones', 'Alcanza 20 sesiones antes de acabar el mes.', 'Mensual', '🚀', monthWorkouts.length, 20, 'sesiones', 500),
    item(`monthly-${monthId}-strength`, 'Fuerza del mes', 'Completa 8 sesiones de fuerza este mes.', 'Mensual', '💪', strength, 8, 'sesiones', 300),
    item(`monthly-${monthId}-cardio`, 'Cardio constante', 'Completa 8 sesiones de cardio este mes.', 'Mensual', '🏃', cardio, 8, 'sesiones', 300),
    item(`monthly-${monthId}-variety`, 'Mes todoterreno', 'Entrena 4 tipos diferentes este mes.', 'Mensual', '🌈', types, 4, 'tipos', 350),
    item(`monthly-${monthId}-distance`, 'Kilómetros del mes', 'Acumula 40 km en tus entrenamientos este mes.', 'Mensual', '🗺️', distance, 40, 'km', 350),
    item(`monthly-${monthId}-minutes`, 'Doce horas activas', 'Entrena 720 minutos durante este mes.', 'Mensual', '⏱️', minutes, 720, 'min', 350),
  ]
}

export function getLatestUnlockedAchievement(workouts: Workout[], xp: number, now = new Date()): ProgressItem | undefined {
  const sessions = completed(workouts).sort((a, b) => a.date.localeCompare(b.date))
  const seen = new Set<string>()
  let latest: ProgressItem | undefined

  for (let index = 0; index < sessions.length; index += 1) {
    const snapshot = sessions.slice(0, index + 1)
    const snapshotDate = new Date(sessions[index].date)
    const newlyUnlocked = [
      ...getAchievementProgress(snapshot, 0, snapshotDate).filter(progress => progress.category !== 'Niveles'),
      ...getWeeklyChallenges(snapshot, snapshotDate),
    ]
    for (const progress of newlyUnlocked) {
      if (progress.unlocked && !seen.has(progress.id)) {
        seen.add(progress.id)
        latest = progress
      }
    }
  }

  const current = [
    ...getAchievementProgress(sessions, xp, now),
    ...getWeeklyChallenges(sessions, now),
  ]
  for (const progress of current) {
    if (progress.unlocked && !seen.has(progress.id)) {
      seen.add(progress.id)
      latest = progress
    }
  }

  return latest
}

export function getNewWorkoutXpBonus(previous: Workout[], workout: Workout, currentXp: number): number {
  const beforeDate = previous.length
    ? new Date(Math.max(...previous.map(item => new Date(item.date).getTime())))
    : new Date(workout.date)
  const afterWorkouts = [...previous, workout]
  const earned = new Set([
    ...getAchievementProgress(previous, currentXp, beforeDate),
    ...getWeeklyChallenges(previous, beforeDate),
  ].filter(progress => progress.unlocked).map(progress => progress.id))

  let totalXp = 40
  for (let iteration = 0; iteration < levels.length + 2; iteration += 1) {
    const newlyUnlocked = [
      ...getAchievementProgress(afterWorkouts, currentXp + totalXp, new Date(workout.date)),
      ...getWeeklyChallenges(afterWorkouts, new Date(workout.date)),
    ].filter(progress => progress.unlocked && !earned.has(progress.id))

    if (newlyUnlocked.length === 0) break
    for (const progress of newlyUnlocked) earned.add(progress.id)
    totalXp += newlyUnlocked.reduce((sum, progress) => sum + progress.rewardXp, 0)
  }

  return totalXp - 40
}
