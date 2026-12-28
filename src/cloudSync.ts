import { db, type Profile, type UserRoutine, type WeightEntry, type Workout } from './db'
import { supabase } from './supabase'

type Row = Record<string, unknown>

function profileToRow(profile: Profile, userId: string): Row {
  return {
    id: profile.id,
    user_id: userId,
    name: profile.name,
    avatar: profile.avatar,
    color: profile.color,
    sex: profile.sex ?? null,
    weight_kg: profile.weightKg ?? null,
    level: profile.level,
    location: profile.location,
    equipment: profile.equipment,
    weekly_goal: profile.weeklyGoal,
    xp: profile.xp,
    streak: profile.streak,
    created_at: profile.createdAt,
    updated_at: profile.updatedAt ?? profile.createdAt,
  }
}

function profileFromRow(row: Row): Profile {
  return {
    id: row.id as string,
    ownerId: row.user_id as string,
    name: row.name as string,
    avatar: (row.avatar as string | null) ?? '🏃',
    color: (row.color as string | null) ?? '#2563eb',
    sex: (row.sex as Profile['sex'] | null) ?? undefined,
    weightKg: (row.weight_kg as number | null) ?? undefined,
    level: row.level as Profile['level'],
    location: row.location as Profile['location'],
    equipment: (row.equipment as string[] | null) ?? [],
    weeklyGoal: (row.weekly_goal as number | null) ?? 3,
    xp: (row.xp as number | null) ?? 0,
    streak: (row.streak as number | null) ?? 0,
    createdAt: row.created_at as string,
    updatedAt: (row.updated_at as string | null) ?? row.created_at as string,
  }
}

function workoutToRow(workout: Workout): Row {
  return {
    id: workout.id,
    profile_id: workout.profileId,
    name: workout.name,
    type: workout.type,
    subtype: workout.subtype,
    muscle_group: workout.muscleGroup ?? null,
    location: workout.location,
    date: workout.date,
    duration_minutes: workout.durationMinutes,
    distance_km: workout.distanceKm ?? null,
    calories: workout.calories ?? null,
    sets: workout.sets ?? null,
    reps: workout.reps ?? null,
    weight_kg: workout.weightKg ?? null,
    perceived_effort: workout.perceivedEffort ?? null,
    notes: workout.notes ?? null,
    completed: workout.completed,
    created_at: workout.createdAt,
    updated_at: workout.updatedAt ?? workout.createdAt,
  }
}

function workoutFromRow(row: Row): Workout {
  return {
    id: row.id as string,
    profileId: row.profile_id as string,
    name: row.name as string,
    type: row.type as Workout['type'],
    subtype: row.subtype as string,
    muscleGroup: (row.muscle_group as string | null) ?? undefined,
    location: row.location as Workout['location'],
    date: row.date as string,
    durationMinutes: row.duration_minutes as number,
    distanceKm: (row.distance_km as number | null) ?? undefined,
    calories: (row.calories as number | null) ?? undefined,
    sets: (row.sets as number | null) ?? undefined,
    reps: (row.reps as number | null) ?? undefined,
    weightKg: (row.weight_kg as number | null) ?? undefined,
    perceivedEffort: (row.perceived_effort as number | null) ?? undefined,
    notes: (row.notes as string | null) ?? undefined,
    completed: row.completed as boolean,
    createdAt: row.created_at as string,
    updatedAt: (row.updated_at as string | null) ?? row.created_at as string,
  }
}

function routineToRow(routine: UserRoutine): Row {
  return {
    id: routine.id,
    profile_id: routine.profileId,
    name: routine.name,
    category: routine.category,
    location: routine.location,
    duration: routine.duration,
    description: routine.description,
    exercises: routine.exercises,
    created_at: routine.createdAt,
    updated_at: routine.updatedAt,
  }
}

function routineFromRow(row: Row): UserRoutine {
  return {
    id: row.id as string,
    profileId: row.profile_id as string,
    name: row.name as string,
    category: row.category as string,
    location: row.location as string,
    duration: row.duration as number,
    description: row.description as string,
    exercises: (row.exercises as UserRoutine['exercises'] | null) ?? [],
    createdAt: row.created_at as string,
    updatedAt: (row.updated_at as string | null) ?? row.created_at as string,
  }
}

function weightToRow(entry: WeightEntry): Row {
  return {
    id: entry.id,
    profile_id: entry.profileId,
    weight_kg: entry.weightKg,
    date: entry.date,
    created_at: entry.createdAt,
  }
}

function weightFromRow(row: Row): WeightEntry {
  return {
    id: row.id as string,
    profileId: row.profile_id as string,
    weightKg: row.weight_kg as number,
    date: row.date as string,
    createdAt: row.created_at as string,
  }
}

function mergeLatest<T extends { id: string }>(
  local: T[],
  remote: T[],
  getUpdatedAt: (item: T) => string,
): T[] {
  const merged = new Map(local.map(item => [item.id, item]))
  for (const item of remote) {
    const current = merged.get(item.id)
    if (!current || getUpdatedAt(item) > getUpdatedAt(current)) merged.set(item.id, item)
  }
  return [...merged.values()]
}

async function upsert(table: string, rows: Row[]) {
  if (!supabase || rows.length === 0) return
  const { error } = await supabase.from(table).upsert(rows)
  if (error) throw error
}

export async function syncUserData(userId: string, adoptProfileId?: string): Promise<void> {
  if (!supabase) return

  const unclaimedProfiles = (await db.profiles.toArray()).filter(profile => !profile.ownerId && profile.id === adoptProfileId)
  if (unclaimedProfiles.length) {
    await db.profiles.bulkPut(unclaimedProfiles.map(profile => ({ ...profile, ownerId: userId })))
  }

  const { data: profileRows, error: profileError } = await supabase
    .from('profiles')
    .select('*')
    .eq('user_id', userId)
  if (profileError) throw profileError

  const localProfiles = (await db.profiles.toArray()).filter(profile => profile.ownerId === userId)
  const profiles = mergeLatest(
    localProfiles,
    (profileRows ?? []).map(profileFromRow),
    profile => profile.updatedAt ?? profile.createdAt,
  )
  await db.profiles.bulkPut(profiles)
  await upsert('profiles', profiles.map(profile => profileToRow(profile, userId)))

  const profileIds = profiles.map(profile => profile.id)
  if (profileIds.length === 0) return

  const [workoutRows, routineRows, weightRows] = await Promise.all([
    supabase.from('workouts').select('*').in('profile_id', profileIds),
    supabase.from('routines').select('*').in('profile_id', profileIds),
    supabase.from('weight_entries').select('*').in('profile_id', profileIds),
  ])
  if (workoutRows.error) throw workoutRows.error
  if (routineRows.error) throw routineRows.error
  if (weightRows.error) throw weightRows.error

  const localWorkouts = (await db.workouts.toArray()).filter(workout => profileIds.includes(workout.profileId))
  const workouts = mergeLatest(localWorkouts, (workoutRows.data ?? []).map(workoutFromRow), workout => workout.updatedAt ?? workout.createdAt)
  await db.workouts.bulkPut(workouts)
  await upsert('workouts', workouts.map(workoutToRow))

  const localRoutines = (await db.routines.toArray()).filter(routine => profileIds.includes(routine.profileId))
  const routines = mergeLatest(localRoutines, (routineRows.data ?? []).map(routineFromRow), routine => routine.updatedAt)
  await db.routines.bulkPut(routines)
  await upsert('routines', routines.map(routineToRow))

  const localWeights = (await db.weightEntries.toArray()).filter(entry => profileIds.includes(entry.profileId))
  const weights = mergeLatest(localWeights, (weightRows.data ?? []).map(weightFromRow), entry => entry.createdAt)
  await db.weightEntries.bulkPut(weights)
  await upsert('weight_entries', weights.map(weightToRow))
}