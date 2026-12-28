import { useEffect, useMemo, useState } from 'react'
import {
  CalendarDays, ChevronDown, Dumbbell, Flame, Gift, Home, Medal, Menu,
  Moon, Plus, Settings, Target, Trophy, Users, X, Zap, ChartNoAxesCombined,
  ShieldCheck
} from 'lucide-react'
import { db, type Profile, type Workout, type UserRoutine, type WeightEntry } from './db'
import { ResponsiveContainer, AreaChart, Area, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, LineChart, Line } from 'recharts'
import { Logo } from './components/Logo'
import { routineCatalog } from './routineCatalog'
import './fitduo.css'

const avatars = ['🏃','🏃‍♀️','🏃‍♂️','🏋️','🏋️‍♀️','🏋️‍♂️','🧘','🧘‍♀️','🧘‍♂️','🚴','🚴‍♀️','🚴‍♂️','🥊','🥋','🦸','🦸‍♀️','🦸‍♂️','🦹','🧙','🧙‍♀️','🧙‍♂️','🧝','🧝‍♀️','🧝‍♂️','🧚','🧚‍♀️','🧚‍♂️','👸','🤴','🧑‍🚀','👩‍🚀','👨‍🚀','👩‍🎤','👨‍🎤','👩‍🎨','👨‍🎨','🥷','🧑‍🎤','🧑‍🎨','🤺','⛷️','🏄','🏄‍♀️','🏄‍♂️','🏂','⛹️','⛹️‍♀️','⛹️‍♂️','🤽','🤽‍♀️','🤽‍♂️','🤾','🤾‍♀️','🤾‍♂️','⚽','🐯','🐼','🐺','🦊','🐉','🦁','🐵','🐸','🦄','🐰','🐻']

function App() {
  const [profiles, setProfiles] = useState<Profile[]>([])
  const [workouts, setWorkouts] = useState<Workout[]>([])
  const [activeId, setActiveId] = useState(localStorage.getItem('fitduo-active-profile') || '')
  const [view, setView] = useState('Inicio')
  const [profileMenu, setProfileMenu] = useState(false)
  const [mobileMenu, setMobileMenu] = useState(false)
  const [dark, setDark] = useState(localStorage.getItem('fitduo-theme') === 'dark')
  const [selectedRoutine, setSelectedRoutine] = useState<{ name: string; duration: number } | null>(null)

  useEffect(() => {
    document.documentElement.dataset.theme = dark ? 'dark' : 'light'
    localStorage.setItem('fitduo-theme', dark ? 'dark' : 'light')
  }, [dark])

  useEffect(() => { refresh() }, [])

  async function refresh() {
    const [p, w] = await Promise.all([db.profiles.toArray(), db.workouts.toArray()])
    setProfiles(p)
    setWorkouts(w)
    if (!activeId && p.length) {
      setActiveId(p[0].id)
      localStorage.setItem('fitduo-active-profile', p[0].id)
    }
  }

  async function saveProfile(profile: Omit<Profile, 'id' | 'xp' | 'streak' | 'createdAt'>, id?: string) {
    const item: Profile = {
      ...profile,
      id: id || crypto.randomUUID(),
      xp: id ? profiles.find(p => p.id === id)?.xp ?? 0 : 0,
      streak: id ? profiles.find(p => p.id === id)?.streak ?? 0 : 0,
      createdAt: id ? profiles.find(p => p.id === id)?.createdAt ?? new Date().toISOString() : new Date().toISOString(),
    }
    await db.profiles.put(item)
    if (item.weightKg) {
      await db.weightEntries.put({ id: crypto.randomUUID(), profileId: item.id, weightKg: item.weightKg, date: new Date().toISOString(), createdAt: new Date().toISOString() })
    }
    await db.syncQueue.put({ id: crypto.randomUUID(), entity: 'profile', action: 'upsert', payload: item, createdAt: new Date().toISOString() })
    setActiveId(item.id)
    localStorage.setItem('fitduo-active-profile', item.id)
    await refresh()
  }

  function switchProfile(id: string) {
    setActiveId(id)
    localStorage.setItem('fitduo-active-profile', id)
    setProfileMenu(false)
  }

  async function logWorkout(details: Omit<Workout, 'id' | 'profileId' | 'date' | 'completed' | 'createdAt'>) {
    if (!activeProfile) return
    const workout: Workout = { id: crypto.randomUUID(), profileId: activeProfile.id, ...details, date: new Date().toISOString(), completed: true, createdAt: new Date().toISOString() }
    await db.workouts.put(workout)
    await db.syncQueue.put({ id: crypto.randomUUID(), entity: 'workout', action: 'upsert', payload: workout, createdAt: new Date().toISOString() })
    const updated = { ...activeProfile, xp: activeProfile.xp + 40, streak: activeProfile.streak + 1 }
    await db.profiles.put(updated)
    await db.syncQueue.put({ id: crypto.randomUUID(), entity: 'profile', action: 'upsert', payload: updated, createdAt: new Date().toISOString() })
    await refresh()
  }

  const activeProfile = profiles.find(p => p.id === activeId) || profiles[0]
  const activeWorkouts = useMemo(() => workouts.filter(w => w.profileId === activeProfile?.id), [workouts, activeProfile?.id])

  if (!activeProfile) {
    return <Onboarding onSave={saveProfile} />
  }

  const nav = [
    ['Inicio', Home], ['Entrenar', Dumbbell], ['Rutinas', Target], ['Retos', Trophy],
    ['Duelo', Flame], ['Equipo', Users], ['Recompensas', Gift], ['Estadísticas', ChartNoAxesCombined],
    ['Calendario', CalendarDays], ['Mi perfil', Medal], ['Configuración', Settings],
  ] as const

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <Logo />
        <nav>
          {nav.map(([label, Icon]) => (
            <button key={label} className={view === label ? 'nav-item active' : 'nav-item'} onClick={() => setView(label)}>
              <Icon size={20} /><span>{label}</span>
            </button>
          ))}
        </nav>
        <button className="profile-switcher" onClick={() => setProfileMenu(!profileMenu)}>
          <span className="avatar" style={{ background: activeProfile.color }}>{activeProfile.avatar}</span>
          <span><b>{activeProfile.name}</b><small>{activeProfile.level}</small></span>
          <ChevronDown size={16} />
        </button>
      </aside>

      {profileMenu && <ProfileMenu profiles={profiles} activeId={activeProfile.id} onSwitch={switchProfile} onAdd={() => setView('Mi perfil')} />}

      <main className="main-content">
        <header className="topbar">
          <button className="icon-button mobile-only" onClick={() => setMobileMenu(true)}><Menu size={22} /></button>
          <div className="sync-status"><ShieldCheck size={16} /><span>Datos locales seguros</span><small>Sin conexión requerida</small></div>
          <button className="icon-button" onClick={() => setDark(!dark)} aria-label="Cambiar tema"><Moon size={19} /></button>
          <button className="top-avatar" onClick={() => setProfileMenu(!profileMenu)} style={{ background: activeProfile.color }}>{activeProfile.avatar}</button>
        </header>

        {view === 'Inicio' && <Dashboard profile={activeProfile} profiles={profiles} workouts={activeWorkouts} onLog={() => setView('Entrenar')} />}
        {view === 'Entrenar' && <Training onSave={logWorkout} workouts={activeWorkouts} initialRoutine={selectedRoutine} />}
        {view === 'Rutinas' && <Routines profile={activeProfile} onStart={(name, duration) => { setSelectedRoutine({ name, duration }); setView('Entrenar') }} />}
        {view === 'Retos' && <Challenges profile={activeProfile} workouts={activeWorkouts} />}
        {view === 'Duelo' && <Duel profiles={profiles} workouts={workouts} />}
        {view === 'Equipo' && <Team />}
        {view === 'Recompensas' && <Rewards profile={activeProfile} workouts={activeWorkouts} />}
        {view === 'Estadísticas' && <Statistics profile={activeProfile} workouts={activeWorkouts} />}
        {view === 'Calendario' && <CalendarView workouts={activeWorkouts} />}
        {view === 'Mi perfil' && <ProfilePage profile={activeProfile} onSave={(p) => saveProfile(p, activeProfile.id)} profiles={profiles} onSwitch={switchProfile} />}
        {view === 'Configuración' && <SettingsPage />}
      </main>

      {mobileMenu && <MobileMenu nav={nav} view={view} onSelect={(v) => { setView(v); setMobileMenu(false) }} onClose={() => setMobileMenu(false)} />}

      <nav className="bottom-nav">
        {nav.slice(0, 5).map(([label, Icon]) => (
          <button key={label} className={view === label ? 'active' : ''} onClick={() => setView(label)}><Icon size={20} /><span>{label}</span></button>
        ))}
      </nav>
    </div>
  )
}

function Onboarding({ onSave }: { onSave: (p: Omit<Profile, 'id' | 'xp' | 'streak' | 'createdAt'>) => void }) {
  const [name, setName] = useState('')
  const [avatar, setAvatar] = useState(avatars[0])
  const [level, setLevel] = useState<Profile['level']>('Explorador')
  const [location, setLocation] = useState<Profile['location']>('Casa')
  const [goal, setGoal] = useState(3)
  const [equipment, setEquipment] = useState<string[]>(['Mancuernas', 'Esterilla'])
  const [sex, setSex] = useState<Profile['sex']>('Prefiero no indicar')
  const [weight, setWeight] = useState(0)

  function submit(e: React.FormEvent) { e.preventDefault(); if (name.trim()) onSave({ name: name.trim(), avatar, sex, weightKg:weight||undefined, color: '#2563eb', level, location, equipment, weeklyGoal: goal }) }

  return (
    <div className="onboarding">
      <div className="onboarding-brand"><Logo /><p>Entrenáis diferente. Progresáis juntos.</p></div>
      <form className="onboarding-card" onSubmit={submit}>
        <span className="eyebrow">Configuración inicial</span><h1>Crea tu perfil</h1>
        <label>¿Cómo te llamas?<input required value={name} onChange={e => setName(e.target.value)} placeholder="Tu nombre" /></label>
        <label>Elige tu avatar<div className="avatar-grid">{avatars.map(a => <button type="button" key={a} className={avatar === a ? 'selected' : ''} onClick={() => setAvatar(a)}>{a}</button>)}</div></label>
        <div className="form-grid">
          <label>Nivel inicial<select value={level} onChange={e => setLevel(e.target.value as Profile['level'])}><option>Principiante</option><option>Explorador</option><option>Aventurero</option><option>Élite</option></select></label>
          <label>Entreno en<select value={location} onChange={e => setLocation(e.target.value as Profile['location'])}><option>Casa</option><option>Gimnasio</option></select></label>
          <label>Objetivo semanal<select value={goal} onChange={e => setGoal(Number(e.target.value))}><option value="2">2 sesiones</option><option value="3">3 sesiones</option><option value="4">4 sesiones</option><option value="5">5 sesiones</option></select></label>
          <label>Sexo<select value={sex} onChange={e => setSex(e.target.value as Profile['sex'])}><option>Hombre</option><option>Mujer</option><option>Prefiero no indicar</option></select></label>
          <label>Peso corporal (kg, opcional)<input type="number" min="0" step="0.1" value={weight} onChange={e => setWeight(Number(e.target.value))} /></label>
        </div>
        <label>Equipamiento principal<div className="chips">{(location === 'Casa' ? ['Mancuernas','Esterilla','Bandas','Banco','Bicicleta'] : ['Máquinas','Poleas','Mancuernas','Barras','Cardio']).map(item => <button type="button" key={item} className={equipment.includes(item) ? 'chip selected' : 'chip'} onClick={() => setEquipment(equipment.includes(item) ? equipment.filter(x => x !== item) : [...equipment, item])}>{item}</button>)}</div></label>
        <div className="form-grid">
        </div>
        <button className="primary-button" type="submit"><Plus size={18} /> Crear perfil</button>
      </form>
    </div>
  )
}

function ProfileMenu({ profiles, activeId, onSwitch, onAdd }: { profiles: Profile[]; activeId: string; onSwitch: (id: string) => void; onAdd: () => void }) {
  return <div className="profile-popover">{profiles.map(p => <button key={p.id} className={p.id === activeId ? 'selected' : ''} onClick={() => onSwitch(p.id)}><span className="avatar" style={{ background: p.color }}>{p.avatar}</span><span><b>{p.name}</b><small>{p.level}</small></span>{p.id === activeId && <ShieldCheck size={16} />}</button>)}<button className="add-profile" onClick={onAdd}><Plus size={16} /> Gestionar perfiles</button></div>
}

function Dashboard({ profile, profiles, workouts, onLog }: { profile: Profile; profiles: Profile[]; workouts: Workout[]; onLog: () => void }) {
  const completedWeek = workouts.filter(w => { const d = new Date(w.date); const now = new Date(); const diff = (now.getTime() - d.getTime()) / 86400000; return diff >= 0 && diff < 7 }).length
  const xpNext = 500
  const xpProgress = Math.min(profile.xp / xpNext * 100, 100)
  return <div className="page">
    <div className="page-heading"><div><span className="eyebrow">Hoy</span><h1>Hola, {profile.name}</h1><p>Tu próximo avance empieza con una buena sesión.</p></div><button className="primary-button" onClick={onLog}><Plus size={18} /> Registrar entrenamiento</button></div>
    <div className="dashboard-grid">
      <section className="card level-card"><div className="level-top"><span className="avatar large" style={{ background: profile.color }}>{profile.avatar}</span><div><small>Nivel deportivo</small><h2>{profile.level}</h2></div></div><div className="xp-row"><span><Zap size={16} /> {profile.xp} XP</span><span>{xpNext} XP</span></div>{(()=>{const p=calculateSportProgress(profile,workouts);return <div className="level-readiness"><b>Preparación: {p.readiness}%</b><div className="progress"><span style={{width:`${p.readiness}%`}}/></div><small>{p.reasons.join(' · ')}</small></div>})()}</section>
      <section className="card stat-card"><span className="stat-icon blue"><Dumbbell size={20} /></span><small>Esta semana</small><strong>{completedWeek} / {profile.weeklyGoal}</strong><p>entrenamientos completados</p></section>
      <section className="card stat-card"><span className="stat-icon orange"><Flame size={20} /></span><small>Racha actual</small><strong>{profile.streak} {profile.streak === 1 ? 'sesión' : 'sesiones'}</strong><p>la constancia suma</p></section>
      <section className="card stat-card"><span className="stat-icon purple"><Medal size={20} /></span><small>Último logro</small><strong>{workouts.length ? '¡A entrenar!' : 'Primer paso'}</strong><p>{workouts.length ? 'Sesión registrada' : 'Completa tu primer entrenamiento'}</p></section>
    </div>
    <div className="content-grid">
      <section className="card activity-card"><div className="card-heading"><div><small>Actividad reciente</small><h2>Esta semana</h2></div><button onClick={onLog}>Ver todo</button></div><div className="week-bars">{['L','M','X','J','V','S','D'].map((day,i) => { const active = i < completedWeek; return <div key={day}><span className={active ? 'bar active' : 'bar'} /><small>{day}</small></div> })}</div></section>
      <section className="card team-card"><div className="card-heading"><div><small>FIT DUO</small><h2>Progresáis juntos</h2></div><Users size={22} /></div><div className="team-avatars">{profiles.map(p => <span key={p.id} className="avatar" style={{ background: p.color }}>{p.avatar}</span>)}</div><p>{profiles.length === 2 ? 'El dúo está preparado para alcanzar el próximo objetivo.' : 'Añade el segundo perfil para formar tu equipo.'}</p><button className="secondary-button" onClick={() => document.querySelector<HTMLButtonElement>('.nav-item:nth-child(6)')?.click()}>Ver equipo</button></section>
    </div>
  </div>
}

function Training({ onSave, workouts, initialRoutine }: { onSave: (details: Omit<Workout, 'id'|'profileId'|'date'|'completed'|'createdAt'>) => Promise<void>; workouts: Workout[]; initialRoutine: { name: string; duration: number } | null }) {
  const [name,setName] = useState(initialRoutine?.name || 'Entrenamiento de fuerza')
  const [type,setType] = useState<Workout['type']>('Fuerza')
  const [location,setLocation] = useState<'Casa'|'Gimnasio'|'Exterior'>('Gimnasio')
  const [duration,setDuration] = useState(initialRoutine?.duration || 45)
  const [distance,setDistance] = useState(0)
  const [calories,setCalories] = useState(0)
  const [sets,setSets] = useState(3)
  const [reps,setReps] = useState(10)
  const [weight,setWeight] = useState(0)
  const [effort,setEffort] = useState(5)
  const [notes,setNotes] = useState('')
  const [saved,setSaved] = useState(false)
  const [subtype,setSubtype] = useState('Tren superior')

  const subtypeOptions: Record<Workout['type'], string[]> = {
    Fuerza:['Tren superior','Tren inferior','Full body','Pecho','Espalda','Piernas','Glúteos','Hombros','Brazo','Abdomen','Carga libre','Máquinas'],
    Cardio:['Correr','Caminar','Ciclismo','Natación','Elíptica','Remo','Cuerda','Cinta','Vídeo / baile','Escaleras','Deporte'],
    Movilidad:['Movilidad general','Caderas','Espalda','Hombros','Tobillos','Yoga','Estiramientos'],
    Recuperación:['Caminata suave','Respiración','Liberación miofascial','Sesión de recuperación','Descanso activo'],
    Deporte:['Fútbol','Baloncesto','Pádel','Tenis','Boxeo','Artes marciales','Senderismo','Otro deporte'],
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    await onSave({ name, type, subtype, location, durationMinutes:duration, distanceKm:distance||undefined, calories:calories||undefined, sets:type==='Fuerza'?sets:undefined, reps:type==='Fuerza'?reps:undefined, weightKg:type==='Fuerza'&&weight?weight:undefined, perceivedEffort:effort, notes:notes.trim()||undefined })
    setSaved(true); setTimeout(()=>setSaved(false),2500)
  }

  function changeType(value: Workout['type']) { setType(value); setSubtype(subtypeOptions[value][0]) }

  return <div className="page"><div className="page-heading"><div><span className="eyebrow">ENTRENAR</span><h1>Registrar sesión</h1><p>Cuanto más completo sea el registro, mejor podrás analizar tu progreso.</p></div></div><div className="training-layout"><form className="card form-card detailed-form" onSubmit={submit}><h2>Detalles del entrenamiento</h2><div className="form-grid"><label>Nombre de la sesión<input required value={name} onChange={e=>setName(e.target.value)}/></label><label>Tipo de entrenamiento<select value={type} onChange={e=>changeType(e.target.value as Workout['type'])}><option>Fuerza</option><option>Cardio</option><option>Movilidad</option><option>Recuperación</option><option>Deporte</option></select></label><label>Modalidad<select value={subtype} onChange={e=>setSubtype(e.target.value)}>{subtypeOptions[type].map(v=><option key={v}>{v}</option>)}</select></label></div><div className="form-grid"><label>Ubicación<select value={location} onChange={e=>setLocation(e.target.value as 'Casa'|'Gimnasio'|'Exterior')}><option>Casa</option><option>Gimnasio</option><option>Exterior</option></select></label><label>Duración (min)<input type="number" min="1" max="360" value={duration} onChange={e=>setDuration(Number(e.target.value))}/></label><label>Esfuerzo percibido ({effort}/10)<input type="range" min="1" max="10" value={effort} onChange={e=>setEffort(Number(e.target.value))}/></label></div>{type==='Fuerza' && <div className="form-grid"><label>Series<input type="number" min="1" max="20" value={sets} onChange={e=>setSets(Number(e.target.value))}/></label><label>Repeticiones<input type="number" min="1" max="100" value={reps} onChange={e=>setReps(Number(e.target.value))}/></label><label>Peso usado (kg)<input type="number" min="0" step="0.5" value={weight} onChange={e=>setWeight(Number(e.target.value))}/></label></div>}{(type==='Cardio'||type==='Deporte'||subtype==='Caminata suave')&&<div className="form-grid"><label>Distancia (km)<input type="number" min="0" step="0.1" value={distance} onChange={e=>setDistance(Number(e.target.value))}/></label><label>Calorías estimadas (opc.)<input type="number" min="0" value={calories} onChange={e=>setCalories(Number(e.target.value))}/></label></div>}<label>Notas<textarea rows={3} value={notes} onChange={e=>setNotes(e.target.value)} placeholder="Sensaciones, variantes, cómo te sentiste..."/></label><button className="primary-button" type="submit"><Dumbbell size={18}/> Completar entrenamiento</button>{saved&&<p className="success"><ShieldCheck size={16}/> Entrenamiento guardado</p>}</form><section className="card"><div className="card-heading"><div><small>Historial</small><h2>Sesiones recientes</h2></div></div>{workouts.length?<div className="history-list">{workouts.slice(-8).reverse().map(w=><div key={w.id}><span className="history-icon"><Dumbbell size={18}/></span><span><b>{w.name}</b><small>{w.type} · {w.subtype} · {new Date(w.date).toLocaleDateString()}</small></span><strong>{w.durationMinutes} min</strong></div>)}</div>:<div className="empty-state"><Dumbbell/><p>Aún no hay sesiones registradas.</p></div>}</section></div></div>
}

function Routines({ profile, onStart }: { profile: Profile; onStart: (name: string, duration: number) => void }) {
  const [filter,setFilter] = useState('Todas')
  const [custom,setCustom] = useState<UserRoutine[]>([])
  const [showForm,setShowForm] = useState(false)
  const [name,setName] = useState('Mi rutina')
  const [category,setCategory] = useState('Fuerza')
  const [location,setLocation] = useState('Casa')
  const [duration,setDuration] = useState(45)
  const [description,setDescription] = useState('')
  const [exerciseText,setExerciseText] = useState('Sentadilla — 3×10 · 90 s\nPress de pecho — 3×10 · 90 s')

  async function refreshRoutines() { setCustom(await db.routines.where('profileId').equals(profile.id).toArray()) }
  useEffect(() => { refreshRoutines() }, [profile.id])

  async function saveRoutine(e: React.FormEvent) {
    e.preventDefault()
    const exercises = exerciseText.split('\n').map(line=>line.trim()).filter(Boolean).map(line=>{
      const parts=line.split('—').map(part=>part.trim())
      return { name: parts[0] || 'Ejercicio', detail: parts[1] || '3×10 · 60 s' }
    })
    const now=new Date().toISOString()
    const routine: UserRoutine={id:crypto.randomUUID(),profileId:profile.id,name:name.trim(),category,location,duration,description:description.trim() || 'Rutina personalizada',exercises,createdAt:now,updatedAt:now}
    await db.routines.put(routine)
    await db.syncQueue.put({id:crypto.randomUUID(),entity:'routine',action:'upsert',payload:routine,createdAt:now})
    setShowForm(false); await refreshRoutines()
  }

  async function deleteRoutine(id:string) {
    if (!window.confirm('¿Eliminar esta rutina?')) return
    await db.routines.delete(id)
    await db.syncQueue.put({id:crypto.randomUUID(),entity:'routine',action:'delete',payload:{id},createdAt:new Date().toISOString()})
    await refreshRoutines()
  }

  const filters=['Todas','Fuerza','Full body','Cardio','Movilidad','Recuperación']
  const visible=routineCatalog.filter(r=>filter==='Todas'||r.category===filter)
  return <div className="page routines-page"><div className="page-heading"><div><span className="eyebrow">RUTINAS</span><h1>Biblioteca y rutinas propias</h1><p>Elige una plantilla eficiente o crea una sesión adaptada a tu equipamiento.</p></div><button className="primary-button" onClick={()=>setShowForm(!showForm)}><Plus size={18}/>{showForm?'Cerrar':'Nueva rutina'}</button></div>
    {showForm && <form className="card routine-form" onSubmit={saveRoutine}><div className="form-grid"><label>Nombre<input required value={name} onChange={e=>setName(e.target.value)}/></label><label>Categoría<select value={category} onChange={e=>setCategory(e.target.value)}><option>Fuerza</option><option>Full body</option><option>Cardio</option><option>Movilidad</option><option>Recuperación</option></select></label><label>Duración (min)<input type="number" min="5" max="240" value={duration} onChange={e=>setDuration(Number(e.target.value))}/></label></div><label>Ubicación<select value={location} onChange={e=>setLocation(e.target.value)}><option>Casa</option><option>Gimnasio</option><option>Exterior</option><option>Cualquiera</option></select></label><label>Descripción<input value={description} onChange={e=>setDescription(e.target.value)} placeholder="Objetivo de la rutina"/></label><label>Ejercicios — una línea por ejercicio<textarea value={exerciseText} onChange={e=>setExerciseText(e.target.value)} rows={5}/></label><button className="primary-button" type="submit">Guardar rutina</button></form>}
    {custom.length>0 && <section className="routine-section"><div className="section-heading"><h2>Mis rutinas</h2><span>{custom.length} guardadas</span></div><div className="routine-grid">{custom.map(r=><article className="routine-card custom" key={r.id}><div className="routine-card-head"><span>{r.category}</span><button onClick={()=>deleteRoutine(r.id)} aria-label="Eliminar rutina">×</button></div><h2>{r.name}</h2><p>{r.description}</p><div className="routine-meta"><b>{r.duration} min</b><span>{r.location}</span></div><details><summary>{r.exercises.length} ejercicios</summary>{r.exercises.map((ex,i)=><div className="exercise-row" key={i}><b>{ex.name}</b><span>{ex.detail}</span></div>)}</details><button className="secondary-button" onClick={()=>onStart(r.name,r.duration)}>Empezar rutina</button></article>)}</div></section>}
    <section className="routine-section"><div className="routine-toolbar">{filters.map(f=><button key={f} className={filter===f?'active':''} onClick={()=>setFilter(f)}>{f}</button>)}</div><div className="routine-grid">{visible.map(r=><article className="routine-card" key={r.id}><div className="routine-card-head"><span>{r.category}</span><small>{r.location}</small></div><h2>{r.name}</h2><p>{r.description}</p><div className="routine-meta"><b>{r.duration} min</b><span>{r.level}</span></div><details><summary>{r.exercises.length} ejercicios</summary>{r.exercises.map((ex,i)=><div className="exercise-row" key={i}><b>{ex.name}</b><span>{ex.detail}</span></div>)}</details><button className="secondary-button" onClick={()=>onStart(r.name,r.duration)}>Empezar rutina</button></article>)}</div></section>
  </div>
}
function Challenges({ profile, workouts }: { profile: Profile; workouts: Workout[] }) {
  const count=workouts.length
  const strength=workouts.filter(w=>w.type==='Fuerza').length
  const cardio=workouts.filter(w=>w.type==='Cardio').length
  const recovery=workouts.filter(w=>w.type==='Movilidad'||w.type==='Recuperación').length
  const activeWeeks=new Set(workouts.map(w=>{const d=new Date(w.date);const day=(d.getDay()+6)%7;d.setDate(d.getDate()-day);return d.toISOString().slice(0,10)})).size
  const modalities=new Set(workouts.map(w=>w.type)).size
  const maxDistance=Math.max(0,...workouts.map(w=>w.distanceKm||0))
  let next: Profile['level']=profile.level
  let readiness=0
  let reasons:string[]=[]
  if(profile.level==='Principiante') {
    readiness=Math.min(100, Math.round((count/8*35)+(activeWeeks/4*35)+(recovery/2*15)+(Math.min(strength+cardio,4)/4*15)))
    reasons=[`${count}/8 sesiones registradas`, `${activeWeeks}/4 semanas activas`, `${recovery}/2 recuperaciones o movilidad`]
    if(count>=8 && activeWeeks>=4 && recovery>=2) next='Explorador'
  } else if(profile.level==='Explorador') {
    readiness=Math.min(100, Math.round((count/24*30)+(activeWeeks/8*30)+(strength/6*20)+(cardio/6*20)))
    reasons=[`${count}/24 sesiones totales`, `${activeWeeks}/8 semanas activas`, `${strength}/6 sesiones de fuerza`, `${cardio}/6 cardio`]
    if(count>=24 && activeWeeks>=8 && strength>=6 && cardio>=6 && modalities>=3) next='Aventurero'
  } else if(profile.level==='Aventurero') {
    readiness=Math.min(100, Math.round((count/60*25)+(activeWeeks/16*25)+(strength/15*20)+(cardio/15*20)+(Math.min(maxDistance,10)/10*10)))
    reasons=[`${count}/60 sesiones totales`, `${activeWeeks}/16 semanas activas`, `${strength}/15 fuerza`, `${cardio}/15 cardio`, `${maxDistance.toFixed(1)} km máximo registrado`]
    if(count>=60 && activeWeeks>=16 && strength>=15 && cardio>=15 && maxDistance>=10) next='Élite'
  } else {
    readiness=100
    reasons=['Mantén la regularidad y supera tus retos avanzados']
  }
  return {next,readiness,reasons}
}

export default App

export const challenges = [
  {
    id: 'reto-1',
    title: 'Reto Principiante: Actívate',
    description: 'Completa al menos 3 entrenamientos esta semana.',
    criteria: '3 entrenamientos',
    rewardXp: 100,
    rewardStreak: 3,
    level: 'Principiante',
  },
  {
    id: 'reto-2',
    title: 'Reto Explorador: Consistencia',
    description: 'Mantén tu racha de entrenamientos: completa 5 días seguidos.',
    criteria: '5 días seguidos',
    rewardXp: 150,
    rewardStreak: 5,
    level: 'Explorador',
  },
  {
    id: 'reto-3',
    title: 'Reto Aventurero: Supera tus límites',
    description: 'Aumenta el peso en tus ejercicios de fuerza en al menos un 10% esta semana.',
    criteria: '10% más peso',
    rewardXp: 200,
    rewardStreak: 7,
    level: 'Aventurero',
  },
  {
    id: 'reto-4',
    title: 'Reto Élite: Desafío total',
    description: 'Completa un entrenamiento de cada tipo esta semana: Fuerza, Cardio, Movilidad y Recuperación.',
    criteria: '4 tipos de entrenamiento',
    rewardXp: 250,
    rewardStreak: 10,
    level: 'Élite',
  },
]
