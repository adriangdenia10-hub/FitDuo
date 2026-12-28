import {useEffect,useMemo,useState} from 'react'
import {BarChart3,CalendarDays,Dumbbell,Flame,Gift,Home,Medal,Moon,Plus,Settings,Target,Trophy,Users,ShieldCheck} from 'lucide-react'
import {db,type Profile,type Workout} from './db'
import {routineCatalog} from './routineCatalog'
import './fitduo.css'
import './theme.css'
import { ResponsiveContainer, BarChart, XAxis, YAxis, CartesianGrid, Tooltip, Legend, Bar } from 'recharts';
import { createBrowserSupabaseClient } from '@supabase/auth-helpers-nextjs';

const icons=['🏃','🏃‍♀️','🏋️','🏋️‍♀️','🧘','🚴','🥊','🦸','🦸‍♀️','🧙','🧙‍♀️','👸','🤴','🐯','🐼','🐺','🦊','🐉','🦁','🐵','🐸','🦄','🐰','🐻']

export default function App(){
 const[profiles,setProfiles]=useState<Profile[]>([]);const[workouts,setWorkouts]=useState<Workout[]>([]);const[activeId,setActiveId]=useState(localStorage.getItem('fitduo-active-profile')||'');const[view,setView]=useState('Inicio');const[dark,setDark]=useState(localStorage.getItem('fitduo-theme')==='dark');const [session, setSession] = useState<any>(null);
 useEffect(()=>{document.documentElement.dataset.theme=dark?'dark':'light';localStorage.setItem('fitduo-theme',dark?'dark':'light')},[dark]);useEffect(()=>{refresh()},[])
 async function refresh(){const[p,w]=await Promise.all([db.profiles.toArray(),db.workouts.toArray()]);setProfiles(p);setWorkouts(w);if(!activeId&&p.length){setActiveId(p[0].id);localStorage.setItem('fitduo-active-profile',p[0].id)}}
 async function saveProfile(data:Omit<Profile,'id'|'xp'|'streak'|'createdAt'>,id?:string){const old=profiles.find(p=>p.id===id);const item:Profile={...data,id:id||crypto.randomUUID(),xp:old?.xp||0,streak:old?.streak||0,createdAt:old?.createdAt||new Date().toISOString()};await db.profiles.put(item);setActiveId(item.id);await refresh()}
 async function logWorkout(d:Omit<Workout,'id'|'profileId'|'date'|'completed'|'createdAt'>){const p=profiles.find(p=>p.id===activeId)||profiles[0];if(!p)return;const w:Workout={id:crypto.randomUUID(),profileId:p.id,...d,date:new Date().toISOString(),completed:true,createdAt:new Date().toISOString()};await db.workouts.put(w);await db.profiles.put({...p,xp:p.xp+40,streak:p.streak+1});await refresh()}
 const active=profiles.find(p=>p.id===activeId)||profiles[0];const mine=useMemo(()=>workouts.filter(w=>w.profileId===active?.id),[workouts,active?.id]);if(!active)return <Onboarding onSave={saveProfile}/>
 const nav:[string,typeof Home][]=[['Inicio',Home],['Entrenar',Dumbbell],['Rutinas',Target],['Retos',Trophy],['Duelo',Flame],['Equipo',Users],['Recompensas',Gift],['Estadísticas',BarChart3],['Calendario',CalendarDays],['Mi perfil',Medal],['Configuración',Settings]]
 return <div className="app-shell"><aside className="sidebar"><div className="brand-row"><div className="brand-mark">FD</div><b>FIT DUO</b></div><nav>{nav.map(([label,Icon])=><button key={label} className={`nav-item ${view===label?'active':''}`} onClick={()=>setView(label)}><Icon size={20}/><span>{label}</span></button>)}</nav><button className="profile-switcher" onClick={()=>setView('Mi perfil')}><span className="avatar">{active.avatar}</span><span><b>{active.name}</b><small>{active.level}</small></span></button></aside><main className="main-content"><header className="topbar"><div className="sync-status"><ShieldCheck size={16}/><span>Datos locales seguros</span></div><button className="icon-button" onClick={()=>setDark(!dark)}><Moon size={19}/></button></header>{view==='Inicio'&&<Dashboard profile={active} workouts={mine}/>} {view==='Entrenar'&&<Training onSave={logWorkout} workouts={mine}/>} {view==='Rutinas'&&<Routines profile={active}/>} {view==='Retos'&&<Challenges profile={active} workouts={mine}/>} {view==='Duelo'&&<Duel profiles={profiles} workouts={workouts}/>} {view==='Equipo'&&<Simple icon={<Users/>} title="Equipo" text="Retos cooperativos por nivel sin compartir datos privados."/>} {view==='Recompensas'&&<Rewards profile={active} workouts={mine}/>} {view==='Estadísticas'&&<Stats workouts={mine}/>} {view==='Calendario'&&<Calendar workouts={mine}/>} {view==='Mi perfil'&&<ProfilePage profile={active} profiles={profiles} onSwitch={setActiveId} onSave={saveProfile}/>} {view==='Configuración'&&<Simple icon={<Settings/>} title="Configuración" text="Tema claro/oscuro y almacenamiento local activo."/>}</main><nav className="bottom-nav">{nav.slice(0,5).map(([label,Icon])=><button key={label} className={view===label?'active':''} onClick={()=>setView(label)}><Icon size={20}/><span>{label}</span></button>)}</nav></div>
}

function Onboarding({onSave}:{onSave:(p:Omit<Profile,'id'|'xp'|'streak'|'createdAt'>)=>void}){const[name,setName]=useState('');const[avatar,setAvatar]=useState(icons[0]);const[level,setLevel]=useState<Profile['level']>('Principiante');return <div className="onboarding"><form className="onboarding-card" onSubmit={e=>{e.preventDefault();if(name.trim())onSave({name:name.trim(),avatar,color:'#2563eb',level,location:'Casa',equipment:[],weeklyGoal:3})}}><span className="eyebrow">Configuración inicial</span><h1>Crea tu perfil</h1><label>Nombre<input required value={name} onChange={e=>setName(e.target.value)}/></label><div className="avatar-tabs"><button type="button" className="active">Iconos</button><button type="button">Ilustrados</button><button type="button">Fantasía</button></div><div className="avatar-grid">{icons.map(a=><button type="button" key={a} className={avatar===a?'selected':''} onClick={()=>setAvatar(a)}>{a}</button>)}</div><label>Nivel<select value={level} onChange={e=>setLevel(e.target.value as Profile['level'])}><option>Principiante</option><option>Explorador</option><option>Aventurero</option><option>Experto</option><option>Élite</option></select></label><button className="primary-button"><Plus size={18}/>Crear perfil</button></form></div>}

function Dashboard({profile,workouts}:{profile:Profile;workouts:Workout[]}){return <div className="page"><div className="page-heading"><h1>Hola, {profile.name}</h1></div><div className="dashboard-grid"><section className="card level-card"><h2>{profile.level}</h2><b>Progresión personal</b><div className="progress"><span style={{width:`${Math.min(workouts.length*5,100)}%`}}/></div></section><section className="card stat-card"><small>Sesiones</small><strong>{workouts.length}</strong></section><section className="card stat-card"><small>Racha</small><strong>{profile.streak}</strong></section></div><div className="chart-container"><ResponsiveContainer width="100%" height={300}><BarChart data={workouts}><CartesianGrid strokeDasharray="3 3" /><XAxis dataKey="date" /><YAxis /><Tooltip /><Legend /><Bar dataKey="xp" fill="#2563eb" /></BarChart></ResponsiveContainer></div></div>}

function Training({onSave,workouts}:{onSave:(d:Omit<Workout,'id'|'profileId'|'date'|'completed'|'createdAt'>)=>Promise<void>;workouts:Workout[]}){const[name,setName]=useState('Entrenamiento');const[type,setType]=useState<Workout['type']>('Fuerza');const[subtype,setSubtype]=useState('Tren superior');const[location,setLocation]=useState<'Casa'|'Gimnasio'|'Exterior'>('Gimnasio');const[duration,setDuration]=useState(45);const[distance,setDistance]=useState(0);const[effort,setEffort]=useState(5);const[notes,setNotes]=useState('');const options:Record<Workout['type'],string[]>={Fuerza:['Tren superior','Tren inferior','Full body','Máquinas','Peso libre'],Cardio:['Correr','Caminar','Ciclismo','Natación','Vídeo / baile'],Movilidad:['General','Caderas','Espalda','Hombros','Tobillos','Yoga'],Recuperación:['Caminata suave','Respiración','Descanso activo'],Deporte:['Fútbol','Pádel','Tenis','Boxeo','HYROX','Otro']};return <div className="page"><h1>Registrar sesión</h1><div className="training-layout"><form className="card form-card" onSubmit={async e=>{e.preventDefault();await onSave({name,type,subtype,location,durationMinutes:duration,distanceKm:distance||undefined,perceivedEffort:effort,notes:notes.trim()||undefined})}}><div className="form-grid"><label>Nombre<input value={name} onChange={e=>setName(e.target.value)}/></label><label>Tipo<select value={type} onChange={e=>{const t=e.target.value as Workout['type'];setType(t);setSubtype(options[t][0])}}><option>Fuerza</option><option>Cardio</option><option>Movilidad</option><option>Recuperación</option><option>Deporte</option></select></label><label>Modalidad<select value={subtype} onChange={e=>setSubtype(e.target.value)}>{options[type].map(v=><option key={v}>{v}</option>)}</select></label></div><div className="form-grid"><label>Ubicación<select value={location} onChange={e=>setLocation(e.target.value as 'Casa'|'Gimnasio'|'Exterior')}><option>Casa</option><option>Gimnasio</option><option>Exterior</option></select></label><label>Duración min<input type="number" value={duration} onChange={e=>setDuration(Number(e.target.value))}/></label><label>Esfuerzo {effort}/10<input type="range" min="1" max="10" value={effort} onChange={e=>setEffort(Number(e.target.value))}/></label></div>{(type==='Cardio'||type==='Deporte')&&<label>Distancia km<input type="number" value={distance} onChange={e=>setDistance(Number(e.target.value))}/></label>}<label>Notas<textarea rows={3} value={notes} onChange={e=>setNotes(e.target.value)}/></label><button className="primary-button">Completar entrenamiento</button></form><section className="card"><h2>Historial</h2>{workouts.slice(-8).reverse().map(w=><div className="history-row" key={w.id}><b>{w.name}</b><span>{w.durationMinutes} min · {w.type}</span></div>)}</section></div></div>}

function Routines({profile}:{profile:Profile}){const[filter,setFilter]=useState('Todas');const[show,setShow]=useState(false);const[name,setName]=useState('Mi rutina');const[exerciseText,setExerciseText]=useState('Sentadilla — 3×10 · 90 s\nPress de pecho — 3×10 · 90 s');async function save(e:React.FormEvent){e.preventDefault();const now=new Date().toISOString();const exercises=exerciseText.split('\n').map(line=>{const[n,d]=line.split('—').map(x=>x?.trim());return{name:n||'Ejercicio',detail:d||''}});await db.routines.put({id:crypto.randomUUID(),profileId:profile.id,name,category:'Personalizada',location:'Cualquiera',duration:45,description:'Rutina propia',exercises,createdAt:now,updatedAt:now});setShow(false)}const filters=['Todas','Fuerza','Full body','Cardio','Movilidad','Recuperación'];const visible=routineCatalog.filter(r=>filter==='Todas'||r.category===filter);return <div className="page"><div className="page-heading"><h1>Rutinas</h1><button className="primary-button" onClick={()=>setShow(!show)}><Plus size={18}/>Nueva rutina</button></div>{show&&<form className="card routine-form" onSubmit={save}><label>Nombre<input value={name} onChange={e=>setName(e.target.value)}/></label><label>Ejercicios, uno por línea<textarea rows={5} value={exerciseText} onChange={e=>setExerciseText(e.target.value)}/></label><button className="primary-button">Guardar</button></form>}<div className="routine-toolbar">{filters.map(f=><button key={f} className={filter===f?'active':''} onClick={()=>setFilter(f)}>{f}</button>)}</div><div className="routine-grid">{visible.map(r=><article className="routine-card" key={r.id}><div className="routine-card-head"><span>{r.category}</span><small>{r.location}</small></div><h2>{r.name}</h2><p>{r.description}</p><details><summary>{r.exercises.length} ejercicios</summary>{r.exercises.map((ex,i)=><div className="exercise-row" key={i}><b>{ex.name}</b><span>{ex.detail}</span></div>)}</details></article>)}</div></div>}

function Challenges({profile,workouts}:{profile:Profile;workouts:Workout[]}){const count=workouts.length;const strength=workouts.filter(w=>w.type==='Fuerza').length;const mobility=workouts.filter(w=>w.type==='Movilidad'||w.type==='Recuperación').length;const activeWeeks=new Set(workouts.map(w=>{const d=new Date(w.date);d.setDate(d.getDate()-((d.getDay()+6)%7));return d.toISOString().slice(0,10)})).size;const levels:Record<Profile['level'],{name:string;goal:number;current:number;xp:number}[]>={Principiante:[{name:'Primer entrenamiento',goal:1,current:count,xp:60},{name:'Dos sesiones de fuerza',goal:2,current:strength,xp:75},{name:'Primera caminata',goal:1,current:workouts.filter(w=>w.subtype==='Caminar').length,xp:60},{name:'Primera movilidad',goal:1,current:mobility,xp:60},{name:'Dos semanas activas',goal:2,current:activeWeeks,xp:100}],Explorador:[{name:'Cinco kilómetros',goal:1,current:workouts.some(w=>(w.distanceKm||0)>=5)?1:0,xp:150},{name:'Cinco sesiones de fuerza',goal:5,current:strength,xp:140},{name:'Diez sesiones totales',goal:10,current:count,xp:140},{name:'Ruta de 10 km',goal:1,current:workouts.some(w=>(w.distanceKm||0)>=10)?1:0,xp:180},{name:'Cuatro semanas constantes',goal:4,current:activeWeeks,xp:160}],Aventurero:[{name:'Carrera de 10 km',goal:1,current:workouts.some(w=>w.subtype==='Correr'&&(w.distanceKm||0)>=10)?1:0,xp:220},{name:'Media maratón preparatoria',goal:1,current:workouts.some(w=>(w.distanceKm||0)>=15)?1:0,xp:260},{name:'Veinte sesiones de fuerza',goal:20,current:strength,xp:250},{name:'HYROX adaptado',goal:1,current:workouts.some(w=>w.name.toLowerCase().includes('hyrox'))?1:0,xp:320},{name:'Ocho semanas constantes',goal:8,current:activeWeeks,xp:280}],Experto:[{name:'Maratón completa',goal:1,current:workouts.some(w=>(w.distanceKm||0)>=42.195)?1:0,xp:600},{name:'Cuarenta sesiones de fuerza',goal:40,current:strength,xp:500},{name:'Cien sesiones totales',goal:100,current:count,xp:500},{name:'HYROX experto',goal:1,current:workouts.some(w=>w.name.toLowerCase().includes('hyrox'))?1:0,xp:700},{name:'Doce semanas constantes',goal:12,current:activeWeeks,xp:600}],Élite:[{name:'Media maratón completa',goal:1,current:workouts.some(w=>(w.distanceKm||0)>=21.097)?1:0,xp:400},{name:'HYROX completo',goal:1,current:workouts.some(w=>w.name.toLowerCase().includes('hyrox'))?1:0,xp:500},{name:'Cincuenta sesiones',goal:50,current:count,xp:350},{name:'Diez sesiones de movilidad',goal:10,current:mobility,xp:300},{name:'Temporada de ocho semanas',goal:8,current:activeWeeks,xp:450}]};const daily=[{name:'Mover el cuerpo',goal:1,current:workouts.some(w=>new Date(w.date).toDateString()===new Date().toDateString())?1:0,xp:30},{name:'Esfuerzo consciente',goal:1,current:workouts.some(w=>(w.perceivedEffort||0)>=4)?1:0,xp:25}];const weekly=[{name:'Constancia semanal',goal:profile.weeklyGoal,current:workouts.filter(w=>Date.now()-new Date(w.date).getTime()<604800000).length,xp:100},{name:'Variar entrenamiento',goal:3,current:new Set(workouts.map(w=>w.type)).size,xp:80}];const monthly=[{name:'Mes en movimiento',goal:profile.weeklyGoal*4,current:workouts.filter(w=>Date.now()-new Date(w.date).getTime()<2592000000).length,xp:180},{name:'Variedad mensual',goal:3,current:new Set(workouts.map(w=>w.type)).size,xp:140}];const render=(items:{name:string;goal:number;current:number;xp:number}[],title:string)=><section className="challenge-section"><h2>{title}</h2><div className="challenge-grid">{items.map(c=>{const pct=Math.min(100,Math.round(c.current/c.goal*100));return <article className="challenge-card" key={c.name}><div className="challenge-head"><b>+{c.xp} XP</b></div><h3>{c.name}</h3><p>{c.current}/{c.goal}</p><div className="challenge-progress"><span style={{width:`${pct}%`}}/></div></article>})}</div></section>;return <div className="page"><h1>Desafíos inteligentes</h1>{render(daily,'Retos diarios')}{render(weekly,'Retos semanales')}{render(monthly,'Retos mensuales')}{render(levels[profile.level],`Retos de nivel — ${profile.level}`)}</div>}

function Duel({profiles,workouts}:{profiles:Profile[];workouts:Workout[]}){const scores=profiles.map(p=>{const mine=workouts.filter(w=>w.profileId===p.id);const recent=mine.filter(w=>Date.now()-new Date(w.date).getTime()<604800000).length;return{p,score:Math.min(100,Math.round(recent/Math.max(p.weeklyGoal,1)*100)),recent,count:mine.length}});return <div className="page"><h1>Competición amistosa</h1><div className="duel-grid">{scores.map(s=><article className="duel-card" key={s.p.id}><h2>{s.p.name}</h2><strong>{s.score} pts</strong><p>{s.recent}/{s.p.weeklyGoal} esta semana · {s.count} sesiones</p></article>)}</div></div>}

function Rewards({profile,workouts}:{profile:Profile;workouts:Workout[]}){const count=workouts.length;const strength=workouts.filter(w=>w.type==='Fuerza').length;const cardio=workouts.filter(w=>w.type==='Cardio').length;const mobility=workouts.filter(w=>w.type==='Movilidad'||w.type==='Recuperación').length;const types=new Set(workouts.map(w=>w.type)).size;const rewards:any[]=[];const iconList=['🌱','⭐','🏅','⚡','🔥','💪','👟','🧘','🏔️','🏆','💎','🌟','🧭','🎯','🏁','🥇','🛡️','👑','🌈','🚀'];for(let i=1;i<=40;i++)rewards.push({name:`Medalla de actividad ${i}`,icon:iconList[(i-1)%iconList.length],type:'Medalla',unlocked:count>=i,detail:`Completa ${i} sesiones`});for(let i=1;i<=40;i++)rewards.push({name:`Insignia especializada ${i}`,icon:iconList[(i+4)%iconList.length],type:'Insignia',unlocked:i<=10?types>=Math.ceil(i/3):i<=20?strength>=i:i<=30?cardio>=i-20:mobility>=i-30,detail:'Actividad deportiva progresiva'});for(let i=1;i<=40;i++)rewards.push({name:`Cofre virtual ${i}`,icon:i%4===0?'📦':i%3===0?'✨':'🎁',type:'Cofre',unlocked:profile.xp>=i*50,detail:`Acumula ${i*50} XP`});for(let i=1;i<=40;i++)rewards.push({name:`Personaje aventurero ${i}`,icon:['🧙','🦸','🥷','🧝','🤴','👸','🧑‍🚀','🐉','🦊','🐯'][i%10],type:'Personaje',unlocked:count>=i*2,detail:`Completa ${i*2} sesiones`});for(let i=1;i<=40;i++)rewards.push({name:`Accesorio y fondo ${i}`,icon:['🎒','🕶️','⛑️','🥊','🎽','🧢','👟','🧤','🎧','🏅'][i%10],type:i%3===0?'Fondo':i%3===1?'Marco':'Accesorio',unlocked:profile.streak>=i||count>=i*3||profile.level==='Experto'||profile.level==='Élite',detail:'Actividad, racha o nivel'});const unlocked=rewards.filter(r=>r.unlocked).length;return <div className="page"><div className="page-heading"><div><span className="eyebrow">Recompensas</span><h1>Colección</h1><p>{rewards.length} recompensas · {unlocked} desbloqueadas · {profile.xp} XP</p></div></div><div className="rewards-grid">{rewards.map((r,i)=><article key={`reward-${i}`} className={r.unlocked?'reward-card unlocked':'reward-card locked'}><span className="reward-icon">{r.icon}</span><small>{r.type}</small><h2>{r.name}</h2><p>{r.detail}</p><b>{r.unlocked?'Desbloqueada':'Bloqueada'}</b></article>)}</div></div>}

function Stats({workouts}:{workouts:Workout[]}){const[range,setRange]=useState<'today'|'week'|'month'|'all'>('today');const data=useMemo(()=>{const now=Date.now();return workouts.filter(w=>{const d=new Date(w.date).getTime();return range==='today'?d>=now-86400000:range==='week'?d>=now-604800000:range==='month'?d>=now-2592000000:true})},[workouts,range]);return <div className="page"><h1>Estadísticas</h1><section className="card chart-card"><h2>Sesiones registradas</h2><strong>{data.length}</strong><div className="button-group"><button className={range==='today'?'active':''} onClick={()=>setRange('today')}>Hoy</button><button className={range==='week'?'active':''} onClick={()=>setRange('week')}>Esta semana</button><button className={range==='month'?'active':''} onClick={()=>setRange('month')}>Este mes</button><button className={range==='all'?'active':''} onClick={()=>setRange('all')}>Todo</button></div></section><div className="chart-container"><ResponsiveContainer width="100%" height={300}><BarChart data={data}><CartesianGrid strokeDasharray="3 3" /><XAxis dataKey="date" /><YAxis /><Tooltip /><Legend /><Bar dataKey="xp" fill="#2563eb" /></BarChart></ResponsiveContainer></div></div>}
function Calendar({workouts}:{workouts:Workout[]}){const days=Array.from({length:30},(_,i)=>i+1);return <div className="page"><h1>Calendario</h1><section className="card calendar"><div className="calendar-grid">{days.map(d=><button key={d} className={d===new Date().getDate()?'today':''}>{d}{workouts.some(w=>new Date(w.date).getDate()===d)&&<i/>}</button>)}</div></section></div>}
function ProfilePage({profile,profiles,onSwitch,onSave}:{profile:Profile;profiles:Profile[];onSwitch:(id:string)=>void;onSave:(p:Omit<Profile,'id'|'xp'|'streak'|'createdAt'>,id?:string)=>void}){const[name,setName]=useState(profile.name);const[avatar,setAvatar]=useState(profile.avatar);const[weight,setWeight]=useState(profile.weightKg||0);const[location,setLocation]=useState(profile.location);return <div className="page"><h1>Mi perfil</h1><div className="content-grid"><form className="card form-card" onSubmit={e=>{e.preventDefault();onSave({...profile,name,avatar,weightKg:weight||undefined,location},profile.id)}}><label>Nombre<input value={name} onChange={e=>setName(e.target.value)}/></label><div className="avatar-grid">{icons.map(a=><button type="button" key={a} className={avatar===a?'selected':''} onClick={()=>setAvatar(a)}>{a}</button>)}</div><div className="form-grid"><label>Lugar<select value={location} onChange={e=>setLocation(e.target.value as Profile['location'])}><option>Casa</option><option>Gimnasio</option></select></label><label>Peso corporal kg<input type="number" step="0.1" value={weight} onChange={e=>setWeight(Number(e.target.value))}/></label></div><button className="primary-button">Guardar cambios</button></form><section className="card"><h2>Perfiles</h2>{profiles.map(p=><button className="profile-row" key={p.id} onClick={()=>onSwitch(p.id)}><span className="avatar">{p.avatar}</span><b>{p.name}</b></button>)}</section></div></div>}
function Simple({icon,title,text}:{icon:React.ReactNode;title:string;text:string}){return <div className="page"><div className="simple-hero"><span className="simple-icon">{icon}</span><h1>{title}</h1><p>{text}</p></div></div>}

const supabase = createBrowserSupabaseClient();

// Supabase authentication hooks
useEffect(() => {
  const { data: subscription } = supabase
    .auth.onAuthStateChange(async (event, session) => {
      setSession(session);
      if (session) {
        const { user } = session;
        const { data: profileData, error } = await supabase
          .from('profiles')
          .select('*')
          .eq('id', user.id)
          .single();

        if (error) {
          console.error('Error fetching profile:', error);
        } else {
          setActiveId(profileData.id);
          localStorage.setItem('fitduo-active-profile', profileData.id);
          await refresh();
        }
      } else {
        setActiveId('');
        setProfiles([]);
        setWorkouts([]);
        localStorage.removeItem('fitduo-active-profile');
      }
    });

  return () => {
    subscription?.unsubscribe();
  };
}, []);

// Sign up function
async function signUp(email: string, password: string) {
  const { user, error } = await supabase.auth.signUp({
    email,
    password,
  });

  if (error) {
    console.error('Error signing up:', error.message);
  } else {
    console.log('User signed up:', user);
    // Optionally, you can create a profile for the user here
    await saveProfile({
      name: 'Nuevo Usuario',
      avatar: icons[Math.floor(Math.random() * icons.length)],
      color: '#2563eb',
      level: 'Principiante',
      location: 'Casa',
      equipment: [],
      weeklyGoal: 3,
    }, user.id);
  }
}

// Log in function
async function logIn(email: string, password: string) {
  const { user, error } = await supabase.auth.signIn({
    email,
    password,
  });

  if (error) {
    console.error('Error logging in:', error.message);
  } else {
    console.log('User logged in:', user);
    // User session is automatically handled by the auth listener
  }
}

// Log out function
async function logOut() {
  await supabase.auth.signOut();
  // Session is automatically handled by the auth listener
}

// Password recovery function
async function recoverPassword(email: string) {
  const { error } = await supabase.auth.resetPasswordForEmail(email);

  if (error) {
    console.error('Error sending password recovery email:', error.message);
  } else {
    console.log('Password recovery email sent');
  }
}

// Component for authentication (login/signup)
function Auth() {
  const [isLogin, setIsLogin] = useState(true);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (isLogin) {
      await logIn(email, password);
    } else {
      await signUp(email, password);
    }
  };

  return (
    <div className="auth-container">
      <h2>{isLogin ? 'Iniciar sesión' : 'Registrarse'}</h2>
      <form onSubmit={handleSubmit} className="auth-form">
        <label>
          Correo electrónico
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
        </label>
        <label>
          Contraseña
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
        </label>
        {error && <p className="error-message">{error}</p>}
        <button type="submit" className="primary-button">
          {isLogin ? 'Iniciar sesión' : 'Registrarse'}
        </button>
        <button
          type="button"
          className="toggle-button"
          onClick={() => setIsLogin(!isLogin)}
        >
          {isLogin
            ? '¿No tienes una cuenta? Regístrate'
            : '¿Ya tienes una cuenta? Inicia sesión'}
        </button>
      </form>
      <button
        onClick={() => recoverPassword(email)}
        className="forgot-password-button"
      >
        Olvidé mi contraseña
      </button>
    </div>
  );
}
