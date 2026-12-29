import { useCallback, useEffect, useMemo, useState } from 'react'
import { BarChart3, CalendarDays, Dumbbell, Flame, Gift, Home, Medal, Menu, Moon, Plus, Settings, Target, Trophy, Users, ShieldCheck } from 'lucide-react'
import { ResponsiveContainer, AreaChart, Area, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip } from 'recharts'
import type { Session } from '@supabase/supabase-js'
import { db, type Profile, type UserRoutine, type Workout } from './db'
import { syncUserData } from './cloudSync'
import { getLatestUnlockedAchievement, getLevelForXp, getNewWorkoutXpBonus, getWeeklyStreak, levels } from './rewardLogic'
import { AccountSettings, PausedAccountScreen } from './components/AccountSettings'
import AvatarPicker from './components/AvatarPicker'
import ProfileAvatar from './components/ProfileAvatar'
import TeamPanel from './TeamPanel'
import { ChallengesProgress, RewardsProgress } from './components/ProgressHub'
import { routineCatalog } from './routineCatalog'
import { isSupabaseConfigured, supabase } from './supabase'
import './fitduo.css'
import './theme.css'
import './responsive.css'

const LOGIN_ATTEMPT_LIMIT=3
const LOGIN_WINDOW_MS=15*60*1000
type LoginAttemptState={count:number;windowStarted:number;blockedUntil:number}

function loginAttemptKey(username:string){return `fitduo-login-attempts:${username.trim().toLowerCase()}`}
function readLoginAttempts(username:string):LoginAttemptState{
  try{
    const saved=localStorage.getItem(loginAttemptKey(username))
    if(!saved)return{count:0,windowStarted:Date.now(),blockedUntil:0}
    const value=JSON.parse(saved) as LoginAttemptState
    if(value.blockedUntil>Date.now())return value
    if(Date.now()-value.windowStarted>=LOGIN_WINDOW_MS)return{count:0,windowStarted:Date.now(),blockedUntil:0}
    return value
  }catch{return{count:0,windowStarted:Date.now(),blockedUntil:0}}
}
function recordLoginFailure(username:string):LoginAttemptState{
  const current=readLoginAttempts(username)
  const count=current.count+1
  const next={count,windowStarted:current.windowStarted,blockedUntil:count>=LOGIN_ATTEMPT_LIMIT?Date.now()+LOGIN_WINDOW_MS:0}
  localStorage.setItem(loginAttemptKey(username),JSON.stringify(next))
  return next
}
function clearLoginFailures(username:string){localStorage.removeItem(loginAttemptKey(username))}
function isRestrictedPath(pathname:string){
  return pathname.split('/').some(segment=>{
    try{return ['admin','usuario'].includes(decodeURIComponent(segment).toLowerCase())}
    catch{return false}
  })
}

export default function App(){
  const [profiles,setProfiles]=useState<Profile[]>([])
  const [workouts,setWorkouts]=useState<Workout[]>([])
  const [activeId,setActiveId]=useState(localStorage.getItem('fitduo-active-profile')||'')
  const [view,setView]=useState('Inicio')
  const [mobileMenuOpen,setMobileMenuOpen]=useState(false)
  const [dark,setDark]=useState(localStorage.getItem('fitduo-theme')==='dark')
  const [session,setSession]=useState<Session|null|undefined>(undefined)
  const [readyUserId,setReadyUserId]=useState('')
  const [passwordPolicyUserId,setPasswordPolicyUserId]=useState('')
  const [needsPasswordUpgrade,setNeedsPasswordUpgrade]=useState(false)
  const [accountStatus,setAccountStatus]=useState<{userId:string;paused:boolean;error?:string}|null>(null)
  const [syncMessage,setSyncMessage]=useState('Solo en este dispositivo')

  const refresh=useCallback(async(userId?:string)=>{
    const[allProfiles,allWorkouts]=await Promise.all([db.profiles.toArray(),db.workouts.toArray()])
    const p=userId?allProfiles.filter(profile=>profile.ownerId===userId):allProfiles
    const ids=new Set(p.map(profile=>profile.id))
    const w=allWorkouts.filter(workout=>ids.has(workout.profileId))
    setProfiles(p)
    setWorkouts(w)
    setActiveId(current=>{
      if(!p.some(profile=>profile.id===current)&&p.length){
        localStorage.setItem('fitduo-active-profile',p[0].id)
        return p[0].id
      }
      return current
    })
  },[])

  useEffect(()=>{document.documentElement.dataset.theme=dark?'dark':'light';localStorage.setItem('fitduo-theme',dark?'dark':'light')},[dark])
  useEffect(()=>{if(!supabase)return;let active=true;supabase.auth.getSession().then(({data})=>{if(active)setSession(data.session)});const {data}=supabase.auth.onAuthStateChange((_event,s)=>setSession(s));return()=>{active=false;data.subscription.unsubscribe()}},[])
  useEffect(()=>{
    const userId=session?.user.id
    if(!userId||!supabase)return
    let active=true
    void supabase.rpc('needs_password_upgrade').then(({data,error})=>{
      if(active){setNeedsPasswordUpgrade(Boolean(error)||data===true);setPasswordPolicyUserId(userId)}
    })
    return()=>{active=false}
  },[session?.user.id])
  useEffect(()=>{
    const userId=session?.user.id
    if(!userId||!supabase)return
    let active=true
    void supabase.rpc('is_fitduo_account_paused').then(({data,error})=>{
      if(active)setAccountStatus({userId,paused:!error&&data===true,error:error?'No se pudo comprobar el estado de la cuenta.':''})
    })
    return()=>{active=false}
  },[session?.user.id])
  useEffect(()=>{void Promise.resolve().then(()=>refresh(session?.user.id))},[session?.user.id,refresh])
  useEffect(()=>{
    const userId=session?.user.id
    if(!userId||accountStatus?.userId!==userId||accountStatus.paused||accountStatus.error)return
    let active=true
    const sync=async()=>{
      setSyncMessage('Sincronizando…')
      try{await syncUserData(userId,activeId);if(active)setSyncMessage('Sincronizado')}
      catch{if(active)setSyncMessage('Sin conexión; guardado en este dispositivo')}
      finally{if(active){setReadyUserId(userId);await refresh(userId)}}
    }
    const retry=()=>{void sync()}
    void sync()
    window.addEventListener('online',retry)
    return()=>{active=false;window.removeEventListener('online',retry)}
  },[session?.user.id,activeId,accountStatus,refresh])

  async function pauseAccount(){
    if(!supabase||!session?.user.id)throw new Error('Authentication required')
    const{error}=await supabase.rpc('pause_fitduo_account')
    if(error)throw error
    setAccountStatus({userId:session.user.id,paused:true})
  }

  async function resumeAccount(){
    if(!supabase||!session?.user.id)throw new Error('Authentication required')
    const{error}=await supabase.rpc('resume_fitduo_account')
    if(error)throw error
    setAccountStatus({userId:session.user.id,paused:false})
  }

  async function deleteAccount(){
    if(!supabase||!session?.user.id)throw new Error('Authentication required')
    const userId=session.user.id
    const loginName=session.user.email?.split('@')[0]
    const{error}=await supabase.functions.invoke('delete-account')
    if(error)throw error
    const profileIds=await db.profiles.where('ownerId').equals(userId).primaryKeys()
    try{
      await db.transaction('rw',db.profiles,db.workouts,db.routines,db.weightEntries,db.syncQueue,async()=>{
        if(profileIds.length){
          await db.workouts.where('profileId').anyOf(profileIds).delete()
          await db.routines.where('profileId').anyOf(profileIds).delete()
          await db.weightEntries.where('profileId').anyOf(profileIds).delete()
          await db.profiles.where('ownerId').equals(userId).delete()
        }
        await db.syncQueue.clear()
      })
    }finally{
      localStorage.removeItem('fitduo-active-profile')
      if(loginName)clearLoginFailures(loginName)
      setProfiles([])
      setWorkouts([])
      setActiveId('')
      setReadyUserId('')
      setAccountStatus(null)
      await supabase.auth.signOut({scope:'local'})
    }
  }

  if(isRestrictedPath(window.location.pathname))return <NotFoundScreen />
  async function saveProfile(data:Omit<Profile,'id'|'xp'|'streak'|'createdAt'>,id?:string){const old=profiles.find(p=>p.id===id);const now=new Date().toISOString();const item:Profile={...data,id:id||crypto.randomUUID(),ownerId:session?.user.id??data.ownerId,xp:old?.xp||0,streak:old?.streak||0,createdAt:old?.createdAt||now,updatedAt:now};await db.profiles.put(item);setActiveId(item.id);localStorage.setItem('fitduo-active-profile',item.id);if(item.ownerId){try{await syncUserData(item.ownerId,item.id);setSyncMessage('Sincronizado')}catch{setSyncMessage('Sin conexión; guardado en este dispositivo')}}await refresh(item.ownerId)}
  async function logWorkout(d:Omit<Workout,'id'|'profileId'|'date'|'completed'|'createdAt'>){
    const p=profiles.find(p=>p.id===activeId)||profiles[0]
    if(!p)return
    const now=new Date().toISOString()
    const w:Workout={id:crypto.randomUUID(),profileId:p.id,...d,date:now,completed:true,createdAt:now,updatedAt:now}
    const previous=workouts.filter(workout=>workout.profileId===p.id)
    const xp=p.xp+40+getNewWorkoutXpBonus(previous,w,p.xp)
    const weeklyStreak=getWeeklyStreak([...previous,w],new Date(now))
    await db.transaction('rw',db.workouts,db.profiles,async()=>{
      await db.workouts.put(w)
      await db.profiles.put({...p,xp,level:getLevelForXp(xp),streak:weeklyStreak,updatedAt:now})
    })
    if(p.ownerId){try{await syncUserData(p.ownerId,p.id);setSyncMessage('Sincronizado')}catch{setSyncMessage('Sin conexión; guardado en este dispositivo')}}
    await refresh(p.ownerId)
  }

  if(isSupabaseConfigured&&session===undefined)return <LoadingScreen />
  if(isSupabaseConfigured&&!session)return <AuthScreen />
  if(session?.user.id&&passwordPolicyUserId!==session.user.id)return <LoadingScreen />
  if(session?.user.id&&needsPasswordUpgrade)return <PasswordUpgradeScreen onComplete={()=>{setNeedsPasswordUpgrade(false);setPasswordPolicyUserId(session.user.id)}} />
  if(session?.user.id&&accountStatus?.userId!==session.user.id)return <LoadingScreen />
  if(session?.user.id&&accountStatus?.paused)return <PausedAccountScreen onResume={resumeAccount} onDelete={deleteAccount}/>
  if(session?.user.id&&accountStatus?.error)return <AccountStatusError onRetry={()=>window.location.reload()} />
  if(session?.user.id&&readyUserId!==session.user.id)return <LoadingScreen />
  const active=profiles.find(p=>p.id===activeId)||profiles[0]
  if(!active)return <Onboarding onSave={saveProfile}/>
  const mine=workouts.filter(w=>w.profileId===active.id)
  const nav:[string,typeof Home][]=[['Inicio',Home],['Entrenar',Dumbbell],['Rutinas',Target],['Retos',Trophy],['Duelo',Flame],['Equipo',Users],['Recompensas',Gift],['Estadísticas',BarChart3],['Calendario',CalendarDays],['Mi perfil',Medal],['Configuración',Settings]]

  return <div className="app-shell">
    {mobileMenuOpen&&<button type="button" className="mobile-overlay" aria-label="Cerrar menú" onClick={()=>setMobileMenuOpen(false)}/>}
    <aside className={`sidebar${mobileMenuOpen?' mobile-open':''}`} aria-label="Navegación principal"><div className="brand-row"><div className="brand-mark"><img src={`${import.meta.env.BASE_URL}favicon.svg`} alt=""/></div><b>FIT DUO</b></div>
      <nav>{nav.map(([label,Icon])=><button key={label} className={`nav-item ${view===label?'active':''}`} onClick={()=>{setView(label);setMobileMenuOpen(false)}}><Icon size={20}/><span>{label}</span></button>)}</nav>
      <button className="profile-switcher" onClick={()=>{setView('Mi perfil');setMobileMenuOpen(false)}}><ProfileAvatar value={active.avatar} color={active.color} className="avatar"/><span><b>{active.name}</b><small>{active.level}</small></span></button>
    </aside>
    <main className="main-content"><header className="topbar"><button type="button" className="icon-button mobile-menu-toggle" aria-label="Abrir menú" aria-expanded={mobileMenuOpen} onClick={()=>setMobileMenuOpen(open=>!open)}><Menu size={19}/></button><div className="sync-status"><ShieldCheck size={16}/><span>{syncMessage}</span></div><button className="icon-button" aria-label="Cambiar tema" onClick={()=>setDark(!dark)}><Moon size={19}/></button></header>
      {view==='Inicio'&&<Dashboard profile={active} workouts={mine} userId={session?.user.id??''}/>}
      {view==='Entrenar'&&<Training onSave={logWorkout} workouts={mine}/>}
      {view==='Rutinas'&&<Routines profile={active}/>}
      {view==='Retos'&&<ChallengesProgress workouts={mine} profile={active}/>}
      {(view==='Duelo'||view==='Equipo')&&<TeamPanel profile={active} userId={session?.user.id??''} mode={view==='Duelo'?'Duelo':'Equipo'}/>}
      {view==='Recompensas'&&<RewardsProgress workouts={mine} xp={active.xp}/>}
      {view==='Estadísticas'&&<Stats workouts={mine}/>}
      {view==='Calendario'&&<Calendar workouts={mine}/>}
      {view==='Mi perfil'&&<ProfilePage profile={active} profiles={profiles} onSwitch={setActiveId} onSave={saveProfile}/>}
      {view==='Configuración'&&<AccountSettings enabled={Boolean(supabase&&session?.user.id)} onPause={pauseAccount} onDelete={deleteAccount}/>}
    </main>
  </div>
}

function LoadingScreen(){return <div className="onboarding"><div className="onboarding-card"><h1>Comprobando acceso</h1></div></div>}
function NotFoundScreen(){return <div className="onboarding"><div className="onboarding-card"><span className="eyebrow">FIT DUO</span><h1>Pagina no encontrada</h1><p>Esta ruta no esta disponible.</p><a className="primary-button" href="./">Volver al inicio</a></div></div>}
function AccountStatusError({onRetry}:{onRetry:()=>void}){return <div className="onboarding"><div className="onboarding-card"><h1>No se pudo comprobar tu cuenta</h1><p>Por seguridad, tus datos siguen bloqueados hasta verificar el estado de la cuenta.</p><button className="primary-button" onClick={onRetry}>Reintentar</button></div></div>}
function PasswordUpgradeScreen({onComplete}:{onComplete:()=>void}){
  const[password,setPassword]=useState('')
  const[error,setError]=useState('')
  const[loading,setLoading]=useState(false)
  async function submit(event:React.FormEvent){
    event.preventDefault()
    if(password.length<12||password.length>64||!/[A-Za-z]/.test(password)||!/[0-9]/.test(password)){
      setError('La contraseña debe tener entre 12 y 64 caracteres e incluir letras y números.')
      return
    }
    if(!supabase)return
    setLoading(true)
    setError('')
    const update=await supabase.auth.updateUser({password})
    if(update.error){setError(update.error.message);setLoading(false);return}
    const marked=await supabase.rpc('mark_password_policy_current')
    if(marked.error)setError('La contraseña se cambió, pero no se pudo confirmar la actualización. Inténtalo de nuevo.')
    else onComplete()
    setLoading(false)
  }
  return <div className="onboarding"><form className="onboarding-card" onSubmit={submit}>
    <span className="eyebrow">Seguridad de la cuenta</span>
    <h1>Actualiza tu contraseña</h1>
    <p>Para continuar, usa una contraseña de al menos 12 caracteres con letras y números.</p>
    <label>Nueva contraseña<input type="password" required minLength={12} maxLength={64} autoComplete="new-password" value={password} onChange={event=>setPassword(event.target.value)} /></label>
    {error&&<p className="auth-error" role="alert">{error}</p>}
    <button className="primary-button" disabled={loading}>{loading?'Actualizando…':'Actualizar contraseña'}</button>
  </form></div>
}
function AuthScreen(){
  const[username,setUsername]=useState('')
  const[password,setPassword]=useState('')
  const[mode,setMode]=useState<'login'|'signup'>('login')
  const[error,setError]=useState('')
  const[loading,setLoading]=useState(false)

  async function submit(e:React.FormEvent){
    e.preventDefault()
    if(!supabase)return
    const normalized=username.trim().toLowerCase()
    if(!/^[a-z0-9_.-]{3,24}$/.test(normalized)){
      setError('El usuario debe tener entre 3 y 24 letras, números, puntos, guiones o guiones bajos.')
      return
    }
    if(mode==='signup'&&(password.length<12||password.length>64||!/[A-Za-z]/.test(password)||!/[0-9]/.test(password))){
      setError('La contraseña debe tener entre 12 y 64 caracteres e incluir letras y números.')
      return
    }
    if(mode==='login'){
      const attempts=readLoginAttempts(normalized)
      if(attempts.blockedUntil>Date.now()){
        const minutes=Math.max(1,Math.ceil((attempts.blockedUntil-Date.now())/60000))
        setError(`Demasiados intentos. Prueba de nuevo en ${minutes} min.`)
        return
      }
    }
    setLoading(true)
    setError('')
    const email=`${normalized}@login.fitduo.invalid`
    try{
      if(mode==='login'){
        const{error:authError}=await supabase.auth.signInWithPassword({email,password})
        if(authError){
          if(authError.status===400){
            const attempts=recordLoginFailure(normalized)
            setError(attempts.blockedUntil>Date.now()?'Demasiados intentos. Prueba de nuevo en 15 min.':`Usuario o contraseña incorrectos. Intentos restantes: ${LOGIN_ATTEMPT_LIMIT-attempts.count}.`)
          }else setError('No se pudo iniciar sesión. Comprueba la conexión e inténtalo de nuevo.')
        }else clearLoginFailures(normalized)
      }else{
        const{data,error:authError}=await supabase.auth.signUp({email,password})
        if(authError)setError(authError.message)
        else if(!data.session)setError('En Supabase debes desactivar la confirmación por email para permitir el acceso sin correo.')
      }
    }catch{
      setError('No se pudo conectar. Comprueba la conexión e inténtalo de nuevo.')
    }finally{
      setLoading(false)
    }
  }

  return <div className="onboarding"><form className="onboarding-card" onSubmit={submit}>
    <span className="eyebrow">FIT DUO</span>
    <h1>{mode==='login'?'Entrar con usuario':'Crear usuario'}</h1>
    <label>Nombre de usuario<input type="text" required autoCapitalize="none" autoComplete="username" maxLength={24} value={username} onChange={e=>setUsername(e.target.value)} /></label>
    <label>Contraseña<input type="password" required autoComplete={mode==='login'?'current-password':'new-password'} minLength={mode==='signup'?12:undefined} maxLength={64} value={password} onChange={e=>setPassword(e.target.value)} /></label>
    {mode==='signup'&&<p>Usa al menos 12 caracteres, con letras y números.</p>}
    {error&&<p className="auth-error">{error}</p>}
    <button className="primary-button" disabled={loading}>{loading?'Procesando…':mode==='login'?'Entrar':'Crear usuario'}</button>
    <button type="button" className="text-button" onClick={()=>{setMode(mode==='login'?'signup':'login');setError('')}}>{mode==='login'?'Crear usuario':'Ya tengo usuario'}</button>
  </form></div>
}

function Onboarding({onSave}:{onSave:(p:Omit<Profile,'id'|'xp'|'streak'|'createdAt'>)=>void}){
  const[name,setName]=useState('')
  const[avatar,setAvatar]=useState('🏃')
  const[level,setLevel]=useState<Profile['level']>('Principiante')
  return <div className="onboarding"><form className="onboarding-card" onSubmit={event=>{event.preventDefault();if(name.trim())onSave({name:name.trim(),avatar,color:'#2563eb',level,location:'Casa',equipment:[],weeklyGoal:3})}}>
    <span className="eyebrow">Configuración inicial</span>
    <h1>Crea tu perfil</h1>
    <label>Nombre<input required value={name} onChange={event=>setName(event.target.value)} /></label>
    <AvatarPicker value={avatar} onChange={setAvatar}/>
    <label>Nivel<select value={level} onChange={event=>setLevel(event.target.value as Profile['level'])}><option>Principiante</option><option>Explorador</option><option>Aventurero</option><option>Experto</option><option>Élite</option></select></label>
    <button className="primary-button"><Plus size={18}/>Crear perfil</button>
  </form></div>
}

function getMonthlyWeeklyActivity(workouts: Workout[], now: Date) {
  const monthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1))
  const nextMonthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1))
  const firstWeek = new Date(monthStart)
  firstWeek.setUTCDate(firstWeek.getUTCDate() - ((firstWeek.getUTCDay() + 6) % 7))
  const lastDay = new Date(nextMonthStart)
  lastDay.setUTCDate(0)
  const lastWeek = new Date(lastDay)
  lastWeek.setUTCDate(lastWeek.getUTCDate() - ((lastWeek.getUTCDay() + 6) % 7))

  const data: { week: string; sesiones: number }[] = []
  for (const weekStart = new Date(firstWeek); weekStart <= lastWeek; weekStart.setUTCDate(weekStart.getUTCDate() + 7)) {
    const weekEnd = new Date(weekStart)
    weekEnd.setUTCDate(weekEnd.getUTCDate() + 7)
    const sessions = workouts.filter(workout => {
      const date = new Date(workout.date)
      return workout.completed && date >= monthStart && date < nextMonthStart && date >= weekStart && date < weekEnd
    }).length
    data.push({ week: `Semana ${data.length + 1}`, sesiones: sessions })
  }
  return data
}

function DashboardTeamSummary({userId}:{userId:string}){
  const [summary,setSummary]=useState<{name:string;members:{profile_id:string;name:string;avatar:string}[];streak:number}|null>(null)
  const [loading,setLoading]=useState(true)
  useEffect(()=>{
    let cancelled=false
    async function load(){
      if(!supabase||!userId){if(!cancelled)setLoading(false);return}
      const membership=await supabase.from('fitduo_members').select('group_id').eq('user_id',userId).limit(1)
      if(membership.error){if(!cancelled)setLoading(false);return}
      const groupId=membership.data?.[0]?.group_id
      if(!groupId){if(!cancelled){setSummary(null);setLoading(false)}return}
      const [groupResult,membersResult,streakResult]=await Promise.all([
        supabase.from('fitduo_groups').select('name').eq('id',groupId).single(),
        supabase.rpc('get_group_progress',{p_group_id:groupId}),
        supabase.rpc('get_fitduo_team_streak',{p_group_id:groupId}),
      ])
      if(cancelled)return
      if(groupResult.error||membersResult.error||streakResult.error){setLoading(false);return}
      setSummary({
        name:groupResult.data.name,
        members:(membersResult.data??[]).map((member:{profile_id:string;name:string;avatar:string})=>member),
        streak:Number(streakResult.data??0),
      })
      setLoading(false)
    }
    void load()
    return()=>{cancelled=true}
  },[userId])

  return <section className="card team-card" style={{overflow:'hidden',position:'relative'}}>
    <div style={{position:'absolute',right:-25,top:-36,width:120,height:120,borderRadius:'50%',background:'linear-gradient(135deg,rgba(124,83,214,.14),rgba(67,112,235,.04))'}}/>
    <div style={{position:'relative',display:'flex',justifyContent:'space-between',alignItems:'flex-start',gap:12}}>
      <div><small style={{letterSpacing:'.12em',fontWeight:800,color:'#7653c8'}}>FIT DUO</small><h2 style={{margin:'4px 0 0'}}>Progresáis juntos</h2></div>
      <div aria-label={`${summary?.streak??0} semanas de racha conjunta`} style={{display:'flex',alignItems:'center',gap:6,borderRadius:999,padding:'7px 10px',background:'rgba(255,132,66,.12)',color:'#dc6a2c',fontWeight:800,whiteSpace:'nowrap'}}><Flame size={17}/><span>{summary?.streak??0} sem.</span></div>
    </div>
    {loading?<p style={{margin:'18px 0 0'}}>Cargando equipo…</p>:summary?<>
      <p style={{margin:'14px 0 8px',fontSize:12}}>Equipo</p>
      <strong style={{fontSize:18}}>{summary.name}</strong>
      <div style={{display:'flex',flexWrap:'wrap',gap:8,marginTop:14}}>
        {summary.members.map(member=><div key={member.profile_id} style={{display:'flex',alignItems:'center',gap:8,borderRadius:14,padding:'7px 10px 7px 7px',background:'rgba(115,128,160,.08)'}}><ProfileAvatar value={member.avatar} className="avatar"/><span style={{fontSize:12,fontWeight:700}}>{member.name}</span></div>)}
      </div>
      <p style={{margin:'12px 0 0',fontSize:12}}>Racha conjunta: <strong>{summary.streak} {summary.streak===1?'semana':'semanas'}</strong></p>
    </>:<div style={{marginTop:14}}><strong>Aún no tienes equipo</strong><p style={{margin:'5px 0 0'}}>Crea un equipo o únete desde la pestaña Equipo para progresar juntos.</p></div>}
  </section>
}

function Dashboard({profile,workouts,userId}:{profile:Profile;workouts:Workout[];userId:string}){
  const now = new Date()
  const weekStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()))
  weekStart.setUTCDate(weekStart.getUTCDate() - ((weekStart.getUTCDay() + 6) % 7))
  const week=workouts.filter(w=>w.completed&&new Date(w.date)>=weekStart&&new Date(w.date)<=now)
  const data=getMonthlyWeeklyActivity(workouts,now)
  const latestAchievement=useMemo(()=>getLatestUnlockedAchievement(workouts,profile.xp),[workouts,profile.xp])
  const nextLevel=levels.find(level=>profile.xp<level.minXp)
  const currentLevelXp=[...levels].reverse().find(level=>profile.xp>=level.minXp)?.minXp??0
  const levelProgress=nextLevel?Math.min(100,Math.max(0,(profile.xp-currentLevelXp)/(nextLevel.minXp-currentLevelXp)*100)):100
  return <div className="page">
    <div className="page-heading"><div><span className="eyebrow">Hoy</span><h1>Hola, {profile.name}</h1><p>Tu próximo avance empieza con una buena sesión.</p></div></div>
    <div className="dashboard-grid">
      <section className="card level-card"><div className="level-top"><ProfileAvatar value={profile.avatar} color={profile.color} className="avatar large"/><div><small>Nivel deportivo</small><h2>{profile.level}</h2></div></div><div className="xp-row"><span>{profile.xp.toLocaleString('es-ES')} XP</span><span>{nextLevel?`${nextLevel.minXp.toLocaleString('es-ES')} XP`:'Nivel máximo'}</span></div><div className="progress" role="progressbar" aria-label="Progreso al siguiente nivel" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(levelProgress)}><span style={{width:`${levelProgress}%`}}/></div></section>
      <section className="card stat-card"><small>Esta semana</small><strong>{week.length} / {profile.weeklyGoal}</strong><p>entrenamientos completados</p></section>
      <section className="card stat-card"><small>Racha semanal</small><strong>{getWeeklyStreak(workouts)}</strong><p>semanas consecutivas con entrenamiento</p></section>
      <section className="card stat-card"><small>Último logro</small><strong>{latestAchievement?.title??'Aún no hay logros'}</strong><p>{latestAchievement?`+${latestAchievement.rewardXp} XP · ${latestAchievement.category}`:'Completa entrenamientos para desbloquear recompensas'}</p></section>
    </div>
    <div className="content-grid"><section className="card chart-card"><h2>Actividad mensual · sesiones por semana</h2><ResponsiveContainer width="100%" height={220}><BarChart data={data}><CartesianGrid strokeDasharray="3 3" vertical={false}/><XAxis dataKey="week"/><YAxis allowDecimals={false}/><Tooltip/><Bar dataKey="sesiones" fill="#2563eb" radius={[6,6,0,0]}/></BarChart></ResponsiveContainer></section><DashboardTeamSummary userId={userId}/></div>
  </div>
}

function Training({onSave,workouts}:{onSave:(d:Omit<Workout,'id'|'profileId'|'date'|'completed'|'createdAt'>)=>Promise<void>;workouts:Workout[]}){const[name,setName]=useState('Entrenamiento');const[type,setType]=useState<Workout['type']>('Fuerza');const[subtype,setSubtype]=useState('Tren superior');const[location,setLocation]=useState<'Casa'|'Gimnasio'|'Exterior'>('Gimnasio');const[duration,setDuration]=useState(45);const[distance,setDistance]=useState(0);const[effort,setEffort]=useState(5);const[notes,setNotes]=useState('');const options:Record<Workout['type'],string[]>={Fuerza:['Tren superior','Tren inferior','Full body','Máquinas','Peso libre'],Cardio:['Correr','Caminar','Ciclismo','Natación','Vídeo / baile'],Movilidad:['General','Caderas','Espalda','Hombros','Tobillos','Yoga'],Recuperación:['Caminata suave','Respiración','Descanso activo'],Deporte:['Fútbol','Pádel','Tenis','Boxeo','HYROX','Otro']};return <div className="page"><h1>Registrar sesión</h1><div className="training-layout"><form className="card form-card" onSubmit={async e=>{e.preventDefault();await onSave({name,type,subtype,location,durationMinutes:duration,distanceKm:distance||undefined,perceivedEffort:effort,notes:notes.trim()||undefined})}}><div className="form-grid"><label>Nombre<input value={name} onChange={e=>setName(e.target.value)} /></label><label>Tipo<select value={type} onChange={e=>{const t=e.target.value as Workout['type'];setType(t);setSubtype(options[t][0])}}><option>Fuerza</option><option>Cardio</option><option>Movilidad</option><option>Recuperación</option><option>Deporte</option></select></label><label>Modalidad<select value={subtype} onChange={e=>setSubtype(e.target.value)}>{options[type].map(v=><option key={v}>{v}</option>)}</select></label></div><div className="form-grid"><label>Ubicación<select value={location} onChange={e=>setLocation(e.target.value as 'Casa'|'Gimnasio'|'Exterior')}><option>Casa</option><option>Gimnasio</option><option>Exterior</option></select></label><label>Duración min<input type="number" value={duration} onChange={e=>setDuration(Number(e.target.value))}/></label><label>Esfuerzo {effort}/10<input type="range" min="1" max="10" value={effort} onChange={e=>setEffort(Number(e.target.value))}/></label></div>{(type==='Cardio'||type==='Deporte')&&<label>Distancia km<input type="number" step="0.1" value={distance} onChange={e=>setDistance(Number(e.target.value))}/></label>}<label>Notas<textarea rows={3} value={notes} onChange={e=>setNotes(e.target.value)} /></label><button className="primary-button">Completar entrenamiento</button></form><section className="card"><h2>Historial</h2>{workouts.slice(-8).reverse().map(w=><div className="history-row" key={w.id}><b>{w.name}</b><span>{w.durationMinutes} min · {w.type}</span></div>)}</section></div></div>}

function Routines({profile}:{profile:Profile}){
  const[filter,setFilter]=useState('Todas')
  const[show,setShow]=useState(false)
  const[name,setName]=useState('Mi rutina')
  const[exerciseText,setExerciseText]=useState('Sentadilla — 3×10 · 90 s\nPress de pecho — 3×10 · 90 s')
  const[personal,setPersonal]=useState<UserRoutine[]>([])
  useEffect(()=>{void db.routines.where('profileId').equals(profile.id).toArray().then(setPersonal)},[profile.id])
  async function save(e:React.FormEvent){
    e.preventDefault()
    const now=new Date().toISOString()
    const exercises=exerciseText.split('\n').map(line=>{const[n,d]=line.split('—').map(x=>x?.trim());return{name:n||'Ejercicio',detail:d||''}})
    const routine:UserRoutine={id:crypto.randomUUID(),profileId:profile.id,name,category:'Personalizada',location:'Cualquiera',duration:45,description:'Rutina propia',exercises,createdAt:now,updatedAt:now}
    await db.routines.put(routine)
    setPersonal(current=>[routine,...current])
    if(profile.ownerId)void syncUserData(profile.ownerId,profile.id).catch(()=>undefined)
    setShow(false)
  }
  const filters=['Todas','Fuerza','Full body','Cardio','Movilidad','Recuperación','Personalizada']
  const visible=routineCatalog.filter(r=>filter==='Todas'||r.category===filter)
  const own=personal.filter(r=>filter==='Todas'||filter==='Personalizada'||r.category===filter)
  return <div className="page"><div className="page-heading"><h1>Rutinas</h1><button className="primary-button" onClick={()=>setShow(!show)}><Plus size={18}/>Nueva rutina</button></div>{show&&<form className="card routine-form" onSubmit={save}><label>Nombre<input value={name} onChange={e=>setName(e.target.value)}/></label><label>Ejercicios, uno por línea<textarea rows={5} value={exerciseText} onChange={e=>setExerciseText(e.target.value)}/></label><button className="primary-button">Guardar</button></form>}<div className="routine-toolbar" role="group" aria-label="Filtrar rutinas">{filters.map(f=><button type="button" key={f} aria-pressed={filter===f} className={filter===f?'active':''} onClick={()=>setFilter(f)}>{f}</button>)}</div><div className="routine-grid">{own.map(r=><article className="routine-card" key={r.id}><div className="routine-card-head"><span>{r.category}</span><small>{r.location}</small></div><h2>{r.name}</h2><p>{r.description}</p><details><summary>{r.exercises.length} ejercicios</summary>{r.exercises.map((ex,i)=><div className="exercise-row" key={i}><b>{ex.name}</b><span>{ex.detail}</span></div>)}</details></article>)}{visible.map(r=><article className="routine-card" key={r.id}><div className="routine-card-head"><span>{r.category}</span><small>{r.location}</small></div><h2>{r.name}</h2><p>{r.description}</p><details><summary>{r.exercises.length} ejercicios</summary>{r.exercises.map((ex,i)=><div className="exercise-row" key={i}><b>{ex.name}</b><span>{ex.detail}</span></div>)}</details></article>)}</div></div>
}

function Challenges({profile,workouts}:{profile:Profile;workouts:Workout[]}){const count=workouts.length;const strength=workouts.filter(w=>w.type==='Fuerza').length;const mobility=workouts.filter(w=>w.type==='Movilidad'||w.type==='Recuperación').length;const activeWeeks=new Set(workouts.map(w=>{const d=new Date(w.date);d.setDate(d.getDate()-((d.getDay()+6)%7));return d.toISOString().slice(0,10)})).size;const levels:Record<string,{name:string;goal:number;current:number;xp:number}[]>={Principiante:[{name:'Primer entrenamiento',goal:1,current:count,xp:60},{name:'Dos sesiones de fuerza',goal:2,current:strength,xp:75},{name:'Primera caminata',goal:1,current:workouts.filter(w=>w.subtype==='Caminar').length,xp:60},{name:'Primera movilidad',goal:1,current:mobility,xp:60},{name:'Dos semanas activas',goal:2,current:activeWeeks,xp:100}],Explorador:[{name:'Cinco kilómetros',goal:1,current:workouts.some(w=>(w.distanceKm||0)>=5)?1:0,xp:150},{name:'Cinco sesiones de fuerza',goal:5,current:strength,xp:140},{name:'Diez sesiones totales',goal:10,current:count,xp:140},{name:'Ruta de 10 km',goal:1,current:workouts.some(w=>(w.distanceKm||0)>=10)?1:0,xp:180},{name:'Cuatro semanas constantes',goal:4,current:activeWeeks,xp:160}],Aventurero:[{name:'Carrera de 10 km',goal:1,current:workouts.some(w=>w.subtype==='Correr'&&(w.distanceKm||0)>=10)?1:0,xp:220},{name:'Media maratón preparatoria',goal:1,current:workouts.some(w=>(w.distanceKm||0)>=15)?1:0,xp:260},{name:'Veinte sesiones de fuerza',goal:20,current:strength,xp:250},{name:'HYROX adaptado',goal:1,current:workouts.some(w=>w.name.toLowerCase().includes('hyrox'))?1:0,xp:320},{name:'Ocho semanas constantes',goal:8,current:activeWeeks,xp:280}],Experto:[{name:'Maratón completa',goal:1,current:workouts.some(w=>(w.distanceKm||0)>=42.195)?1:0,xp:600},{name:'Cuarenta sesiones de fuerza',goal:40,current:strength,xp:500},{name:'Cien sesiones totales',goal:100,current:count,xp:500},{name:'HYROX experto',goal:1,current:workouts.some(w=>w.name.toLowerCase().includes('hyrox'))?1:0,xp:700},{name:'Doce semanas constantes',goal:12,current:activeWeeks,xp:600}],Élite:[{name:'Media maratón completa',goal:1,current:workouts.some(w=>(w.distanceKm||0)>=21.097)?1:0,xp:400},{name:'HYROX completo',goal:1,current:workouts.some(w=>w.name.toLowerCase().includes('hyrox'))?1:0,xp:500},{name:'Cincuenta sesiones',goal:50,current:count,xp:350},{name:'Diez sesiones de movilidad',goal:10,current:mobility,xp:300},{name:'Temporada de ocho semanas',goal:8,current:activeWeeks,xp:450}]};const daily=[{name:'Mover el cuerpo',goal:1,current:workouts.some(w=>new Date(w.date).toDateString()===new Date().toDateString())?1:0,xp:30},{name:'Esfuerzo consciente',goal:1,current:workouts.some(w=>(w.perceivedEffort||0)>=4)?1:0,xp:25}];const weekly=[{name:'Constancia semanal',goal:profile.weeklyGoal,current:workouts.filter(w=>Date.now()-new Date(w.date).getTime()<604800000).length,xp:100},{name:'Variar entrenamiento',goal:3,current:new Set(workouts.map(w=>w.type)).size,xp:80}];const monthly=[{name:'Mes en movimiento',goal:profile.weeklyGoal*4,current:workouts.filter(w=>Date.now()-new Date(w.date).getTime()<2592000000).length,xp:180},{name:'Variedad mensual',goal:3,current:new Set(workouts.map(w=>w.type)).size,xp:140}];const render=(items:{name:string;goal:number;current:number;xp:number}[],title:string)=><section className="challenge-section"><h2>{title}</h2><div className="challenge-grid">{items.map(c=>{const pct=Math.min(100,Math.round(c.current/c.goal*100));return <article className="challenge-card" key={c.name}><div className="challenge-head"><b>+{c.xp} XP</b></div><h3>{c.name}</h3><p>{c.current}/{c.goal}</p><div className="challenge-progress"><span style={{width:`${pct}%`}}/></div></article>})}</div></section>;return <div className="page"><h1>Desafíos inteligentes</h1>{render(daily,'Retos diarios')}{render(weekly,'Retos semanales')}{render(monthly,'Retos mensuales')}{render(levels[profile.level],`Retos de nivel — ${profile.level}`)}</div>}

function Duel({profiles,workouts}:{profiles:Profile[];workouts:Workout[]}){const scores=profiles.map(p=>{const mine=workouts.filter(w=>w.profileId===p.id);const recent=mine.filter(w=>Date.now()-new Date(w.date).getTime()<604800000).length;return{p,score:Math.min(100,Math.round(recent/Math.max(p.weeklyGoal,1)*100)),recent,count:mine.length}});return <div className="page"><h1>Competición amistosa</h1><div className="duel-grid">{scores.map(s=><article className="duel-card" key={s.p.id}><h2>{s.p.name}</h2><strong>{s.score} pts</strong><p>{s.recent}/{s.p.weeklyGoal} esta semana · {s.count} sesiones</p></article>)}</div></div>}

function Rewards({profile,workouts}:{profile:Profile;workouts:Workout[]}){const count=workouts.length;const strength=workouts.filter(w=>w.type==='Fuerza').length;const cardio=workouts.filter(w=>w.type==='Cardio').length;const mobility=workouts.filter(w=>w.type==='Movilidad'||w.type==='Recuperación').length;const types=new Set(workouts.map(w=>w.type)).size;const rewards:any[]=[];const iconList=['🌱','⭐','🏅','⚡','🔥','💪','👟','🧘','🏔️','🏆','💎','🌟','🧭','🎯','🏁','🥇','🛡️','👑','🌈','🚀'];for(let i=1;i<=40;i++)rewards.push({name:`Medalla de actividad ${i}`,icon:iconList[(i-1)%iconList.length],type:'Medalla',unlocked:count>=i,detail:`Completa ${i} sesiones`});for(let i=1;i<=40;i++)rewards.push({name:`Insignia especializada ${i}`,icon:iconList[(i+4)%iconList.length],type:'Insignia',unlocked:i<=10?types>=Math.ceil(i/3):i<=20?strength>=i:i<=30?cardio>=i-20:mobility>=i-30,detail:'Actividad deportiva progresiva'});for(let i=1;i<=40;i++)rewards.push({name:`Cofre virtual ${i}`,icon:i%4===0?'📦':i%3===0?'✨':'🎁',type:'Cofre',unlocked:profile.xp>=i*50,detail:`Acumula ${i*50} XP`});for(let i=1;i<=40;i++)rewards.push({name:`Personaje aventurero ${i}`,icon:['🧙','🦸','🥷','🧝','🤴','👸','🧑‍🚀','🐉','🦊','🐯'][i%10],type:'Personaje',unlocked:count>=i*2,detail:`Completa ${i*2} sesiones`});for(let i=1;i<=40;i++)rewards.push({name:`Accesorio y fondo ${i}`,icon:['🎒','🕶️','⛑️','🥊','🎽','🧢','👟','🧤','🎧','🏅'][i%10],type:i%3===0?'Fondo':i%3===1?'Marco':'Accesorio',unlocked:profile.streak>=i||count>=i*3||profile.level==='Experto'||profile.level==='Élite',detail:'Actividad, racha o nivel'});const unlocked=rewards.filter(r=>r.unlocked).length;return <div className="page"><div className="page-heading"><div><span className="eyebrow">Recompensas</span><h1>Colección</h1><p>{rewards.length} recompensas · {unlocked} desbloqueadas · {profile.xp} XP</p></div></div><div className="rewards-grid">{rewards.map((r,i)=><article key={`reward-${i}`} className={r.unlocked?'reward-card unlocked':'reward-card locked'}><span className="reward-icon">{r.icon}</span><small>{r.type}</small><h2>{r.name}</h2><p>{r.detail}</p><b>{r.unlocked?'Desbloqueada':'Bloqueada'}</b></article>)}</div></div>}

function Stats({workouts}:{workouts:Workout[]}){
  const[period,setPeriod]=useState<'Semanal'|'Mensual'|'Histórico'>('Semanal')
  const now=new Date()
  const weekStart=new Date(Date.UTC(now.getUTCFullYear(),now.getUTCMonth(),now.getUTCDate()))
  weekStart.setUTCDate(weekStart.getUTCDate()-((weekStart.getUTCDay()+6)%7))
  const monthStart=new Date(Date.UTC(now.getUTCFullYear(),now.getUTCMonth(),1))
  const nextMonthStart=new Date(Date.UTC(now.getUTCFullYear(),now.getUTCMonth()+1,1))
  const filtered=workouts.filter(workout=>{
    if(!workout.completed)return false
    const date=new Date(workout.date)
    if(date>now)return false
    if(period==='Semanal')return date>=weekStart
    if(period==='Mensual')return date>=monthStart&&date<nextMonthStart
    return true
  })
  const data=period==='Semanal'
    ? ['Lun','Mar','Mié','Jue','Vie','Sáb','Dom'].map((day,index)=>{
        const start=new Date(weekStart)
        start.setUTCDate(start.getUTCDate()+index)
        const end=new Date(start)
        end.setUTCDate(end.getUTCDate()+1)
        return {periodo:day,sesiones:filtered.filter(workout=>{const date=new Date(workout.date);return date>=start&&date<end}).length}
      })
    : period==='Mensual'
      ? getMonthlyWeeklyActivity(filtered,now).map(item=>({periodo:item.week,sesiones:item.sesiones}))
      : Object.entries(filtered.reduce((counts,workout)=>{
          const date=new Date(workout.date)
          const key=`${date.getUTCFullYear()}-${String(date.getUTCMonth()+1).padStart(2,'0')}`
          counts[key]=(counts[key]??0)+1
          return counts
        },{} as Record<string,number>))
          .sort(([a],[b])=>a.localeCompare(b))
          .map(([key,sesiones])=>({periodo:new Date(`${key}-01T00:00:00.000Z`).toLocaleDateString('es-ES',{month:'short',year:'2-digit',timeZone:'UTC'}),sesiones}))
  const types:Workout['type'][]=['Fuerza','Cardio','Movilidad','Recuperación','Deporte']
  const typeData=types.map(tipo=>({tipo,sesiones:filtered.filter(workout=>workout.type===tipo).length}))
  const activityTitle=period==='Semanal'?'Sesiones por día esta semana':period==='Mensual'?'Sesiones por semana este mes':'Sesiones por mes · histórico'

  return <div className="page">
    <div className="page-heading"><div><span className="eyebrow">Estadísticas</span><h1>Tu progreso</h1></div></div>
    <div className="period-filter" role="group" aria-label="Filtrar estadísticas">{(['Semanal','Mensual','Histórico'] as const).map(option=><button type="button" key={option} aria-pressed={period===option} className={period===option?'active':''} onClick={()=>setPeriod(option)}>{option}</button>)}</div>
    <div className="stats-grid">
      <section className="card chart-card"><h2>{activityTitle}</h2><ResponsiveContainer width="100%" height={240}><AreaChart data={data}><CartesianGrid strokeDasharray="3 3" vertical={false}/><XAxis dataKey="periodo"/><YAxis allowDecimals={false}/><Tooltip/><Area type="monotone" dataKey="sesiones" stroke="#2563eb" fill="#cfe0ff"/></AreaChart></ResponsiveContainer></section>
      <section className="card chart-card"><h2>Sesiones por tipo · {period.toLowerCase()}</h2><ResponsiveContainer width="100%" height={260}><BarChart data={typeData} layout="vertical" margin={{left:8,right:18,top:4,bottom:4}}><CartesianGrid strokeDasharray="3 3"/><XAxis type="number" allowDecimals={false}/><YAxis dataKey="tipo" type="category" width={96} interval={0}/><Tooltip/><Bar dataKey="sesiones" fill="#2563eb" radius={[0,6,6,0]}/></BarChart></ResponsiveContainer></section>
    </div>
  </div>
}

function calendarDateKey(year:number,month:number,day:number){return `${year}-${String(month+1).padStart(2,'0')}-${String(day).padStart(2,'0')}`}

function Calendar({workouts}:{workouts:Workout[]}){
  const [selectedMonth,setSelectedMonth]=useState(()=>{const today=new Date();return new Date(today.getFullYear(),today.getMonth(),1)})
  const [view,setView]=useState<'year'|'month'>('year')
  const workoutCounts=useMemo(()=>{
    const counts=new Map<string,number>()
    for(const workout of workouts){
      if(!workout.completed)continue
      const date=new Date(workout.date)
      const key=calendarDateKey(date.getFullYear(),date.getMonth(),date.getDate())
      counts.set(key,(counts.get(key)??0)+1)
    }
    return counts
  },[workouts])
  const year=selectedMonth.getFullYear()
  const month=selectedMonth.getMonth()
  const today=new Date()
  const weekDays=['L','M','X','J','V','S','D']

  function monthShape(targetYear:number,targetMonth:number){
    const firstWeekday=(new Date(targetYear,targetMonth,1).getDay()+6)%7
    const daysInMonth=new Date(targetYear,targetMonth+1,0).getDate()
    return {firstWeekday,daysInMonth}
  }

  function moveMonth(amount:number){setSelectedMonth(current=>new Date(current.getFullYear(),current.getMonth()+amount,1))}
  function setYear(value:string){
    const nextYear=Number(value)
    if(Number.isInteger(nextYear)&&nextYear>=1&&nextYear<=9999)setSelectedMonth(current=>new Date(nextYear,current.getMonth(),1))
  }

  function miniMonth(targetMonth:number){
    const shape=monthShape(year,targetMonth)
    const monthName=new Date(year,targetMonth,1).toLocaleDateString('es-ES',{month:'long'})
    const total=Array.from({length:shape.daysInMonth},(_,index)=>workoutCounts.get(calendarDateKey(year,targetMonth,index+1))??0).reduce((sum,count)=>sum+count,0)
    return <section className="calendar-month-card" key={targetMonth}>
      <button type="button" className="calendar-month-title" onClick={()=>{setSelectedMonth(new Date(year,targetMonth,1));setView('month')}}>{monthName}<span>{total} {total===1?'sesión':'sesiones'}</span></button>
      <div className="calendar-mini-head">{weekDays.map((day,index)=><b key={`${day}-${index}`}>{day}</b>)}</div>
      <div className="calendar-mini-grid">
        {Array.from({length:shape.firstWeekday},(_,index)=><span className="calendar-empty" key={`empty-${index}`}/>) }
        {Array.from({length:shape.daysInMonth},(_,index)=>{
          const day=index+1
          const count=workoutCounts.get(calendarDateKey(year,targetMonth,day))??0
          return <span className={`calendar-mini-day${count?' has-workout':''}`} key={day} title={`${day} ${monthName}: ${count} ${count===1?'sesión':'sesiones'}`}>{day}</span>
        })}
      </div>
    </section>
  }

  const shape=monthShape(year,month)
  const monthName=selectedMonth.toLocaleDateString('es-ES',{month:'long',year:'numeric'})
  const monthTotal=Array.from({length:shape.daysInMonth},(_,index)=>workoutCounts.get(calendarDateKey(year,month,index+1))??0).reduce((sum,count)=>sum+count,0)

  return <div className="page">
    <div className="page-heading"><div><span className="eyebrow">Calendario de entrenamientos</span><h1>{view==='year'?`Año ${year}`:monthName}</h1><p>{view==='year'?'Revisa todos los meses y encuentra los días que entrenaste.':`${monthTotal} ${monthTotal===1?'sesión registrada':'sesiones registradas'} en este mes.`}</p></div></div>
    <section className="card calendar">
      {view==='year'?<>
        <div className="calendar-controls"><button type="button" className="secondary-button" aria-label="Año anterior" onClick={()=>setYear(String(year-1))}>‹ Año</button><label>Año<input aria-label="Año del calendario" type="number" min="1" max="9999" value={year} onChange={event=>setYear(event.target.value)}/></label><button type="button" className="secondary-button" aria-label="Año siguiente" onClick={()=>setYear(String(year+1))}>Año ›</button></div>
        <div className="calendar-year-grid">{Array.from({length:12},(_,targetMonth)=>miniMonth(targetMonth))}</div>
      </>:<>
        <div className="calendar-controls calendar-month-controls">
          <button type="button" className="secondary-button" aria-label="Año anterior" onClick={()=>moveMonth(-12)}>‹ Año</button>
          <button type="button" className="secondary-button" aria-label="Mes anterior" onClick={()=>moveMonth(-1)}>‹ Mes</button>
          <input aria-label="Seleccionar mes y año" type="month" value={`${year}-${String(month+1).padStart(2,'0')}`} onChange={event=>{if(event.target.value){const [nextYear,nextMonth]=event.target.value.split('-').map(Number);setSelectedMonth(new Date(nextYear,nextMonth-1,1))}}}/>
          <button type="button" className="secondary-button" aria-label="Mes siguiente" onClick={()=>moveMonth(1)}>Mes ›</button>
          <button type="button" className="secondary-button" aria-label="Año siguiente" onClick={()=>moveMonth(12)}>Año ›</button>
          <button type="button" className="text-button" onClick={()=>setView('year')}>Ver año</button>
        </div>
        <div className="calendar-head">{weekDays.map((day,index)=><b key={`${day}-${index}`}>{day}</b>)}</div>
        <div className="calendar-grid">
          {Array.from({length:shape.firstWeekday},(_,index)=><span className="calendar-empty" key={`empty-${index}`}/>) }
          {Array.from({length:shape.daysInMonth},(_,index)=>{
            const day=index+1
            const count=workoutCounts.get(calendarDateKey(year,month,day))??0
            const isToday=year===today.getFullYear()&&month===today.getMonth()&&day===today.getDate()
            return <button type="button" key={day} className={`calendar-day${isToday?' today':''}${count?' has-workout':''}`} title={`${count} ${count===1?'sesión':'sesiones'}`} aria-label={`${day} de ${monthName}: ${count} ${count===1?'sesión':'sesiones'}`}><span>{day}</span>{count>0&&<i aria-hidden="true"/>}</button>
          })}
        </div>
      </>}
    </section>
  </div>
}
function ProfilePage({profile,profiles,onSwitch,onSave}:{profile:Profile;profiles:Profile[];onSwitch:(id:string)=>void;onSave:(p:Omit<Profile,'id'|'xp'|'streak'|'createdAt'>,id?:string)=>void}){
  const[name,setName]=useState(profile.name)
  const[avatar,setAvatar]=useState(profile.avatar)
  const[weight,setWeight]=useState(profile.weightKg||0)
  const[location,setLocation]=useState(profile.location)
  return <div className="page"><h1>Mi perfil</h1><div className="content-grid">
    <form className="card form-card" onSubmit={event=>{event.preventDefault();onSave({...profile,name,avatar,weightKg:weight||undefined,location},profile.id)}}>
      <label>Nombre<input value={name} onChange={event=>setName(event.target.value)}/></label>
      <AvatarPicker value={avatar} onChange={setAvatar}/>
      <div className="form-grid"><label>Lugar<select value={location} onChange={event=>setLocation(event.target.value as Profile['location'])}><option>Casa</option><option>Gimnasio</option></select></label><label>Peso corporal kg<input type="number" step="0.1" value={weight} onChange={event=>setWeight(Number(event.target.value))}/></label></div>
      <button className="primary-button">Guardar cambios</button>
    </form>
    <section className="card"><h2>Perfiles</h2>{profiles.map(item=><button className="profile-row" key={item.id} onClick={()=>onSwitch(item.id)}><ProfileAvatar value={item.avatar} color={item.color} className="avatar"/><b>{item.name}</b></button>)}</section>
  </div></div>
}
function Simple({icon,title,text}:{icon:React.ReactNode;title:string;text:string}){return <div className="page"><div className="simple-hero"><span className="simple-icon">{icon}</span><h1>{title}</h1><p>{text}</p></div></div>}
