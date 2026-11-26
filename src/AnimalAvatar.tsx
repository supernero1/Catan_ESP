import { AVATARS, AvatarId, avatarFor } from '../shared/avatars';

/** Avatares en SVG para que se vean bien a cualquier tamaño y sin conexión. */
export default function AnimalAvatar({ animal, size = 44, label = false }: { animal?: AvatarId; size?: number; label?: boolean }) {
  const id = avatarFor(animal), info = AVATARS.find(a => a.id === id)!;
  const dark = '#3b4540', cream = '#fff4df', face = info.color;
  const eyes = <><ellipse cx="25" cy="34" rx="2" ry="2.7" fill={dark}/><ellipse cx="39" cy="34" rx="2" ry="2.7" fill={dark}/><circle cx="25.6" cy="33.1" r=".6" fill="white"/><circle cx="39.6" cy="33.1" r=".6" fill="white"/></>;
  const muzzle = <><ellipse cx="32" cy="43" rx="10" ry="7" fill={cream}/><path d="M29 40Q32 38 35 40Q34 43 32 43Q30 43 29 40" fill={dark}/><path d="M32 43v3m0-1q-3 3-5 0m5 0q3 3 5 0" stroke={dark} strokeWidth="1.1" fill="none" strokeLinecap="round"/></>;
  return <svg className="animal-portrait" viewBox="0 0 64 64" width={size} height={size} role={label ? 'img' : undefined} aria-label={label ? info.name : undefined} aria-hidden={!label}>
    <circle cx="32" cy="32" r="31" fill={info.background}/><path d="M6 52q8-10 17 3M58 50q-9-5-13 7" stroke="#89976a" strokeWidth="2" fill="none" opacity=".45"/><ellipse cx="32" cy="61" rx="21" ry="14" fill={id === 'penguin' ? dark : face}/>
    {id === 'rabbit' ? <><ellipse cx="23" cy="18" rx="7" ry="16" transform="rotate(-10 23 18)" fill={face}/><ellipse cx="41" cy="18" rx="7" ry="16" transform="rotate(10 41 18)" fill={face}/><ellipse cx="23" cy="16" rx="3" ry="10" fill="#d4aa9d"/><ellipse cx="41" cy="16" rx="3" ry="10" fill="#d4aa9d"/></> : ['fox', 'cat', 'tiger'].includes(id) ? <><path d="m13 29-1-19q11 0 17 15m6 0q6-15 17-15l-1 19" fill={id === 'fox' ? '#794f39' : face}/><path d="m16 24 0-9 9 8m14 0 9-8v9" fill="#cf8f7f"/></> : id === 'deer' ? <><path d="M23 21 19 8m0 7-6-4m6-1 2-5m20 16 4-13m0 7 6-4m-6-1-2-5" stroke="#7d6c4e" strokeWidth="3" fill="none" strokeLinecap="round"/><ellipse cx="15" cy="24" rx="9" ry="5" transform="rotate(25 15 24)" fill={face}/><ellipse cx="49" cy="24" rx="9" ry="5" transform="rotate(-25 49 24)" fill={face}/></> : id === 'owl' ? <path d="m12 30 3-17 15 10h4l15-10 3 17" fill={face}/> : id !== 'penguin' ? <><ellipse cx="16" cy="23" rx="8" ry={id === 'dog' ? 15 : 8} fill={id === 'panda' ? dark : '#906948'} transform="rotate(12 16 23)"/><ellipse cx="48" cy="23" rx="8" ry={id === 'dog' ? 15 : 8} fill={id === 'panda' ? dark : '#906948'} transform="rotate(-12 48 23)"/></> : null}
    <path d={id === 'fox' ? 'M12 27Q18 17 32 20Q46 17 52 27L48 42Q42 53 32 55Q22 53 16 42Z' : 'M13 32Q12 17 32 18Q52 17 51 32L50 40Q48 54 32 55Q16 54 14 40Z'} fill={face}/>
    {id === 'fox' && <><path d="M13 30 32 45 25 51Q15 47 13 30m38 0L32 45l7 6q10-4 12-21" fill={cream}/><path d="m29 21 3 5 3-5" fill="#c78550"/></>}
    {id === 'cat' && <><path d="m27 21 2 7m3-8v8m5-7-2 7" stroke="#a17b65" strokeWidth="2.5" strokeLinecap="round"/><path d="m12 37 11 3m-11 3 10-1m30-5-11 3m11 3-10-1" stroke="#987862" strokeWidth="1"/></>}
    {id === 'tiger' && <><path d="m26 21 3 7m3-8v7m6-6-3 7M13 31l9 3-8 2m37-5-9 3 8 2M15 40l7 2m27-2-7 2" stroke={dark} strokeWidth="2.4" strokeLinecap="round" fill="none"/><path d="M19 43q3 11 13 11t13-11l-13-5Z" fill={cream}/></>}
    {id === 'panda' && <><ellipse cx="23" cy="34" rx="7" ry="9" transform="rotate(25 23 34)" fill={dark}/><ellipse cx="41" cy="34" rx="7" ry="9" transform="rotate(-25 41 34)" fill={dark}/><circle cx="25" cy="34" r="2" fill={cream}/><circle cx="39" cy="34" r="2" fill={cream}/></>}
    {id === 'deer' && <><path d="M28 26q4-7 8 0l-4 17Z" fill="#f3e3bd"/><circle cx="20" cy="28" r="1.4" fill={cream}/><circle cx="44" cy="28" r="1.4" fill={cream}/></>}
    {id === 'dog' && <path d="M33 19q15-3 17 10l-2 9q-9 4-15-4Z" fill="#936f50"/>}
    {id === 'penguin' && <><path d="M17 32q2-9 10-7l5 6 5-6q8-2 10 7v9q-2 12-15 12T17 41Z" fill={cream}/><path d="m26 41 6-5 6 5-6 4Z" fill="#d7a35d"/></>}
    {id === 'owl' ? <><path d="M15 30q0-10 11-8l6 6 6-6q11-2 11 8v10q-7 15-17 5-10 10-17-5Z" fill="#ebd9b6"/><circle cx="24" cy="34" r="7" fill="#947a50"/><circle cx="40" cy="34" r="7" fill="#947a50"/>{eyes}<path d="m28 43 4-7 4 7-4 5Z" fill="#cf9a4e"/></> : <>{id !== 'panda' && eyes}{id !== 'penguin' && muzzle}</>}
    <ellipse cx="19" cy="41" rx="3" ry="1.8" fill="#d68e76" opacity=".35"/><ellipse cx="45" cy="41" rx="3" ry="1.8" fill="#d68e76" opacity=".35"/>
  </svg>;
}

export function AvatarPicker({ value, onChange }: { value: AvatarId; onChange: (id: AvatarId) => void }) {
  return <fieldset className="avatar-picker"><legend>Elige tu animal <span>10 compañeros de aventura</span></legend>
    <div className="avatar-options">{AVATARS.map(a => <label key={a.id} className={`avatar-option ${value === a.id ? 'chosen' : ''}`}>
      <input type="radio" name="animal-avatar" aria-label={a.name} value={a.id} checked={value === a.id} onChange={() => onChange(a.id)}/>
      <AnimalAvatar animal={a.id} size={39}/><span>{a.name}</span>{value === a.id && <i aria-hidden="true">✓</i>}
    </label>)}</div>
  </fieldset>;
}
