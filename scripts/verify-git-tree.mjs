import { execFileSync } from 'node:child_process'
import assert from 'node:assert/strict'

const git = (...args) => execFileSync('git', args, {encoding:'utf8',maxBuffer:64*1024*1024})
// Inspect blob sizes in the index even if a staged file has since been replaced.
const files = git('ls-files','--stage','-z').split('\0').filter(Boolean)
const paths = []
let max = 0
const objects = []
for (const entry of files) {
  const [metadata, ...parts] = entry.split('\t')
  const name = parts.join('\t')
  const [mode, oid, stage] = metadata.split(' ')
  assert(stage === '0' && mode !== '160000', 'Unmerged or nested repository: '+name)
  assert(!/(^|\/)(Personal Fonts|fonts\/obviously|node_modules|\.build|dist|[^/]+\.app|\.env[^/]*|[^/]*\.(db|sqlite)[^/]*)(\/|$)/i.test(name), name)
  if (name.startsWith('workspace/')) assert(/^workspace\/(?:[^/]+\/)?\.gitkeep$/.test(name), name)
  if (name.startsWith('assets/')) assert(/^assets\/Cutouts\/[^/]+\.png$/.test(name), name)
  if (/\.(mp4|mov|webm|m4v|glb|wav|mp3|m4a)$/i.test(name)) assert(name.includes('/71 SFX PACK/'),name)
  paths.push(name)
  objects.push(oid)
}
const sizes = execFileSync('git',['cat-file','--batch-check=%(objectsize)'],{input:objects.join('\n')+'\n',encoding:'utf8'}).trim().split('\n')
assert.equal(sizes.length,paths.length)
sizes.forEach((size,i)=>{
  assert(Number(size)<=25*1024*1024,paths[i])
  max=Math.max(max,Number(size))
})
const effects = paths.filter(p=>p.includes('/71 SFX PACK/') && /\.(wav|mp3|m4a)$/i.test(p)).length
const cutouts = paths.filter(p=>p.startsWith('assets/Cutouts/')).length
assert(effects>=50 && cutouts>=10 && paths.includes('apps/macos/Package.swift'), 'Missing SFX, cutouts or Swift package')
console.log('VERIFY_GIT_TREE_PASSED',{files:paths.length,max,effects,cutouts})
