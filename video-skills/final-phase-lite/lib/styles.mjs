import {existsSync} from 'node:fs';
import {homedir} from 'node:os';
import path from 'node:path';

const groups = {
  Favorit: ['graphite','lightbox'],
  Lainnya: ['amethyst','cortex','eclipse','eyeshine','gym-edits','papercut','skylight','vlog-edits'],
  Teknologi: ['tech-showcase','tech-education','tech-viral','tech-podcast','tech-crypto','tech-security']
};
export function installedStyles(home=homedir()){
  return Object.entries(groups).flatMap(([group,ids])=>ids.flatMap(id=>{
    const file=['.claude','.agents'].map(dir=>path.join(home,dir,'skills',id,'SKILL.md')).find(p=>existsSync(p));
    const label=id.replace(/(^|-)([a-z])/g,(_,a,b)=>(a?' ':'')+b.toUpperCase());
    return file ? [{group,id,label,file}] : [];
  }));
}
export function styleNote(text,style){
  if(!style) return text;
  const focus=style.group==='Favorit' ? ' Preserve the original pacing, palette, face framing and voice. Vary only relevant 3D objects and text emphasis, including left and right alignment, unless asked otherwise.' : '';
  return `[Editing style ${style.label}] Read "${style.file}" for this edit.${focus} Respect the requested scope.\n${text}`;
}
