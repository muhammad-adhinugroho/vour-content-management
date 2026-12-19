import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,mkdirSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {installedStyles,styleNote} from '../lib/styles.mjs';
import {buildMessage} from '../lib/notes.mjs';

test('Only known installed styles appear once across both roots',t=>{
 const home=mkdtempSync(path.join(tmpdir(),'style-'));
 t.after(()=>rmSync(home,{recursive:true,force:true}));
 for(const rel of ['.agents/skills/vour-adaptive','.claude/skills/vour-adaptive','.agents/skills/skylight','.agents/skills/graphite','.agents/skills/unrelated']){
   const d=path.join(home,rel);
   mkdirSync(d,{recursive:true});
   writeFileSync(path.join(d,'SKILL.md'),'');
 }
 const styles=installedStyles(home);
 assert.deepEqual(styles.map(s=>s.id),['vour-adaptive','skylight']);
 const msg=buildMessage([{text:styleNote('Move left',styles[1]),time:1,source:'live',entry:'comp/index.html'}]);
 assert.ok(msg.includes(styles[1].file)&&msg.includes('Move left')&&msg.includes('comp/index.html'));
 assert.ok(styleNote('Go',styles[0]).includes('Preserve the original pacing'));
 assert.ok(!styleNote('Go',styles[1]).includes('Preserve the original pacing'));
});
test('Follow project preserves original request',()=>assert.equal(styleNote('Go'),'Go'));
