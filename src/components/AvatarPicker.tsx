import { useState } from 'react'

const icons = ['🏃','🏃‍♀️','🏋️','🏋️‍♀️','🧘','🧘‍♀️','🚴','🚴‍♀️','🥊','🥋','🦸','🦸‍♀️','🧙','🧙‍♀️','👸','🤴','🐯','🐼','🐺','🦊','🐉','🦁','🐵','🐸','🦄','🐰','🐻']
const girlSeeds = ['Dina','Iva','Cecile','Elena','Sofia','Valentina','Camila','Isabella','Mariana','Julia','Mia','Emma','Gabriela','Victoria','Lucia','Clara','Nora','Sara','Alma','Irene','Vera','Paula','Lola','Noelia']
const illustrated = Array.from({ length: 24 }, (_, index) => `https://api.dicebear.com/9.x/lorelei/svg?seed=FitDuo-${index + 1}`)
const girls = girlSeeds.map(seed => `https://api.dicebear.com/9.x/lorelei/svg?seed=${encodeURIComponent(seed)}&beardProbability=0&hairProbability=100`)
const fantasy = Array.from({ length: 24 }, (_, index) => `https://api.dicebear.com/9.x/adventurer/svg?seed=Magic-${index + 1}`)
const tabs = ['Iconos', 'Ilustrados', 'Chicas', 'Fantasía'] as const

export default function AvatarPicker({ value, onChange }: { value: string; onChange: (avatar: string) => void }) {
  const [tab, setTab] = useState<(typeof tabs)[number]>('Iconos')
  const list = tab === 'Iconos' ? icons : tab === 'Ilustrados' ? illustrated : tab === 'Chicas' ? girls : fantasy

  return <>
    <div className="avatar-tabs" role="tablist" aria-label="Tipo de avatar">
      {tabs.map(item => <button type="button" role="tab" aria-selected={tab === item} key={item} className={tab === item ? 'active' : ''} onClick={() => setTab(item)}>{item}</button>)}
    </div>
    <div className="avatar-grid">
      {list.map(avatar => <button type="button" key={avatar} aria-label={avatar.startsWith('https:') ? `${tab} avatar` : `Avatar ${avatar}`} className={value === avatar ? 'selected' : ''} onClick={() => onChange(avatar)}>
        {avatar.startsWith('https:') ? <img src={avatar} alt="" loading="lazy" referrerPolicy="no-referrer"/> : avatar}
      </button>)}
    </div>
  </>
}
