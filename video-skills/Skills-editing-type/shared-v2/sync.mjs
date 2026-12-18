// Distribute portable copies so exported skills do not need the workspace.
import {copyFileSync, readFileSync} from 'node:fs';
for(const file of ['v2-models.js','caption-fit.js','context.md','check-captions.py']){
 for(const [name,dir] of [['graphite','template/comp/assets'],['lightbox','template']]){
  const source=new URL(file,import.meta.url);
  const dest=new URL('../library/'+name+'/'+(file.endsWith('.py')?'scripts':file.endsWith('.md')?'reference':dir)+'/'+file,import.meta.url);
  if(process.argv.includes('--check')){
   if(!readFileSync(source).equals(readFileSync(dest)))throw Error('Out of sync '+dest);
  } else copyFileSync(source,dest);
 }
}
