const assert=require('node:assert/strict')
const fs=require('node:fs')
const path=require('node:path')
const vm=require('node:vm')
const root=path.resolve(__dirname,'..')
const source=fs.readFileSync(path.join(root,'index.html'),'utf8')
const sw=fs.readFileSync(path.join(root,'sw.js'),'utf8')
const code=source.slice(source.indexOf('let studioFigureSerial=0'),source.indexOf('\nfunction artwork('))
const ctx=vm.createContext({activeSpace:'mass',recColor:n=>n==null?'unknown':n>=82?'good':n>=60?'medium':'low'})
vm.runInContext(code,ctx)
const regionKeys=['armR','armL','torso','legR','legL']
const muscleKeys=['pec','back','front','side','rear','bi','tri','quad','ham','glute','calf','core']
for(const slot of ['mass','recomp']){
 ctx.activeSpace=slot
 for(const key of regionKeys){
  ctx.key=key
  const svg=vm.runInContext("studioFigure(key,false,null,'body')",ctx)
  assert.equal((svg.match(/data-body-zone=/g)||[]).length,5)
  assert.equal((svg.match(/data-region-selected=/g)||[]).length,1)
  assert(svg.includes('data-region-selected="'+key+'"'))
  assert.equal((svg.match(/class="sketch-marker/g)||[]).length,5)
  assert(svg.includes('data-silhouette="'+(slot==='mass'?'masculine':'feminine')+'"'))
 }
 const front=vm.runInContext("studioFigure('',false,{},'recovery')",ctx)
 const ids=new Set([...front.matchAll(/data-muscle="(.*?)"/g)].map(x=>x[1]))
 assert.deepEqual([...ids].sort(),['bi','core','front','pec','quad','side'])
 assert(front.includes('data-rec-zone=') && front.includes('feGaussianBlur'))
 assert(!source.includes("studioFigure('',true"))
 assert(muscleKeys.every(k=>source.includes(k+':')))
 for(const [preset,keys] of [['upper',['armR','armL','torso']],['lower',['legR','legL']],['all',regionKeys]]){
  ctx.preset=preset
  const svg=vm.runInContext("studioFigure(preset)",ctx)
  assert.deepEqual([...svg.matchAll(/data-region-selected="(.*?)"/g)].map(x=>x[1]).sort(),keys.slice().sort())
  assert(!svg.includes('data-body-zone='))
 }
 console.log(slot,': 5 zones, 6 groupes visibles de face, zones du programme et affichages OK')
}
assert(fs.statSync(path.join(root,'masculine.png')).size>10000)
assert(sw.includes("'./masculine.png'"))
assert(sw.includes("stats-stats-v2.5.1-recomposition"))
assert(source.includes('recFigures(rows,true)'))
assert(source.includes('data-rec-detail="${id}"'))
console.log('Version et cache hors ligne OK')
