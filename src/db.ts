import Dexie, { type EntityTable } from 'dexie'

export type Profile = {
  id: string
  ownerId?: string
  name: string
  avatar: string
  color: string
  sex?: 'Hombre' | 'Mujer' | 'Prefiero no indicar'
  weightKg?: number
  level: 'Principiante' | 'Explorador' | 'Aventurero' | 'Avanzado' | 'Experto' | 'Élite' | 'Leyenda'
  location: 'Casa' | 'Gimnasio'
  equipment: string[]
  weeklyGoal: number
  xp: number
  streak: number
  createdAt: string
  updatedAt?: string
}

export type Workout = {
  id: string
  profileId: string
  name: string
  type: 'Fuerza' | 'Cardio' | 'Movilidad' | 'Recuperación' | 'Deporte'
  subtype: string
  muscleGroup?: string
  location: 'Casa' | 'Gimnasio' | 'Exterior'
  date: string
  durationMinutes: number
  distanceKm?: number
  calories?: number
  sets?: number
  reps?: number
  weightKg?: number
  perceivedEffort?: number
  notes?: string
  completed: boolean
  createdAt: string
  updatedAt?: string
}

export type RoutineExercise = {
  name: string
  detail: string
}

export type UserRoutine = {
  id: string
  profileId: string
  name: string
  category: string
  location: string
  duration: number
  description: string
  exercises: RoutineExercise[]
  createdAt: string
  updatedAt: string
}

export type SyncItem = {
  id: string
  entity: 'profile' | 'workout' | 'routine' | 'weight'
  action: 'upsert' | 'delete'
  payload: unknown
  createdAt: string
}

export type WeightEntry = {
  id: string
  profileId: string
  weightKg: number
  date: string
  createdAt: string
}

export class FitDuoDB extends Dexie {
  profiles!: EntityTable<Profile, 'id'>
  workouts!: EntityTable<Workout, 'id'>
  syncQueue!: EntityTable<SyncItem, 'id'>
  routines!: EntityTable<UserRoutine, 'id'>
  weightEntries!: EntityTable<WeightEntry, 'id'>

  constructor() {
    super('fitduo')
    this.version(1).stores({
      profiles: 'id, name, level, location',
      workouts: 'id, profileId, date, completed',
      syncQueue: 'id, entity, createdAt',
    })
    this.version(2).stores({
      profiles: 'id, name, level, location',
      workouts: 'id, profileId, date, completed',
      syncQueue: 'id, entity, createdAt',
      routines: 'id, profileId, category, location, updatedAt',
    })
    this.version(3).stores({
      profiles: 'id, name, level, location',
      workouts: 'id, profileId, date, completed',
      syncQueue: 'id, entity, createdAt',
      routines: 'id, profileId, category, location, updatedAt',
      weightEntries: 'id, profileId, date',
    })
  }
}

export const db = new FitDuoDB()
