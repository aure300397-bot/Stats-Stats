const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');

const html = fs.readFileSync(path.join(__dirname, '../index.html'), 'utf8');
const source = html.match(/<script>([\s\S]*?)<\/script>/)[1];
const key = 'statsstats.db.v1';

function boot(initial, options={}) {
  const storage = new Map(options.saved || (initial ? [[key, JSON.stringify(initial)]] : []));
  if(!initial&&!options.saved&&!options.fresh&&!options.hash&&!options.search)storage.set('statsstats.space.v1','mass');
  const elements = new Map();
  const element = id => {
    if (!elements.has(id)) {
      const classes=new Set();
      elements.set(id, {
        querySelector: selector=>element(id+" "+selector), innerHTML: '', style:{}, textContent: '', className: '', value: '', hidden:true,
        classList: {add: x=>classes.add(x),remove: x=>classes.delete(x),contains: x=>classes.has(x)},
      });
    }
    return elements.get(id);
  };
  const context = vm.createContext({
    structuredClone, btoa, atob, TextDecoder, TextEncoder,
    localStorage: {getItem: k => storage.get(k) || null, setItem: (k, v) => storage.set(k, v), removeItem:k=>storage.delete(k)},
    document: {getElementById: element, querySelectorAll: () => [],addEventListener() {}},
    window: {Notification:options.Notification,crypto:require('node:crypto').webcrypto,history:{replaceState(){}},scrollTo() {},addEventListener() {},location:{hostname:options.hostname||"",hash:options.hash||"",search:options.search||"",replace:options.replace||(()=>{}),reload:options.reload||(()=>{})}},
    navigator: options.navigator||{},
    setInterval: () => 1, clearInterval() {}, setTimeout: options.setTimeout||(()=>1), clearTimeout: options.clearTimeout||(()=>{}), requestAnimationFrame: f => f(),
    confirm: options.confirm||(() => true), console,
  });
  vm.runInContext(options.simulate?source.replace(/const cloudReady=.*/, 'const cloudReady=true'):source, context);
  return {
    run: code => vm.runInContext(code, context),
    value: code => JSON.parse(vm.runInContext(`JSON.stringify(${code})`, context)),
    dump: () => [...storage],
    stored: () => JSON.parse(storage.get(key)), element,
  };
}

// Données de démonstration synthétiques pour la migration et le calcul de l’IMC.
const historical = {
  seeded: true,
  templates: [
    {id: 'tpl-ua', name: 'Upper A personnalisé', exercises: [{name: 'Développé couché barre', targetSets: 5, targetReps: '4–6'}]},
    {id: 'custom', name: 'Ma séance', exercises: [{name: 'Mon exercice', targetSets: 3}]},
  ],
  sessions: [{id: 'history', date: '2026-05-09', name: 'Upper A', templateId: 'tpl-ua', entries: [
    {name: 'Développé couché barre', sets: [{weight: 80, reps: 6}]},
    {name: 'Gainage planche', sets: [{weight: 0, reps: 45}]},
  ]}],
  body: {heightCm: 200, entries: [{date: '2000-01-15', weight: null, fat: null, muscle: 40, muscleUnit: 'kg'}]},
  exerciseLib: ['Développé couché barre', 'Mon exercice'],
};

test('nouvelle installation : quatre séances avec les volumes convenus', () => {
  const app = boot();
  assert.deepEqual(app.value('db.templates.map(t=>t.name)'),['Haut A','Bas A','Haut B','Bas B']);
  for(const [w,counts] of Array.from({length:11},(_,i)=>[i+1,[20,20,20,20]])){
    app.run('db.manualWeek='+w);
    assert.deepEqual(app.value('db.templates.map(stageCount)'),counts);
  }
  assert.equal(app.value('db.templates[1].exercises[0].name'),'Squat libre profond');
});

test('migration : historique, mesures et modèles personnalisés préservés', () => {
  const app = boot(historical);
  const db = app.stored();
  assert.deepEqual(db.sessions, historical.sessions);
  assert.deepEqual(db.body, historical.body);
  assert.deepEqual(db.templates.find(t => t.id === 'custom'), historical.templates[1]);
  const legacy = db.templates.find(t => t.id === 'tpl-ua');
  assert.deepEqual(legacy, {...historical.templates[0], archived: true});
  assert.equal(app.value("prBefore('Développé couché barre','2026-10-02')"), 96);
  assert.ok(!app.element('v-seance').innerHTML.includes('Upper A personnalisé'));
});

test('rechargement : pas de doublon et pas de réinitialisation des modifications', () => {
  const app = boot(historical);
  app.run('db.templates[0].exercises[0].targetSets=5;save()');
  const once = app.stored();
  const again = boot(once).stored();
  assert.deepEqual(again, once);
  assert.equal(again.templates[0].exercises[0].targetSets, 5);
});

test('modèle archivé : réactivation conservée au prochain chargement', () => {
  const app = boot(historical);
  app.run("toggleTemplateArchive('tpl-ua')");
  const again = boot(app.stored());
  assert.equal(again.value("db.templates.find(t=>t.id==='tpl-ua').archived"), false);
});

test('aucune série suggérée sans répétitions ne devient une performance',()=>{
  const app=boot(historical);
  app.run("db.manualWeek=1;startSession('mass-1');saveSession()");
  assert.equal(app.value("state.session.entries[0].sets[0].weight"),77.5);
  assert.equal(app.value('state.session.entries[0].sets.length'),3);
  assert.equal(app.stored().sessions.length,1);
  app.run("setField(0,0,'reps','7');saveSession()");
  assert.deepEqual(app.stored().sessions[1].entries[0].sets,[{weight:77.5,reps:7}]);
  assert.equal(app.stored().sessions[1].entries.length,1);
  assert.equal(app.element('v-seance').innerHTML.includes('<h1>Bas A</h1>'),true);
});

test('migration octobre et réouverture des modèles archivés',()=>{
  const app=boot({ ...historical,templates:boot().value('OCTOBER'),programVersions:['2026-10-priorite-jambes'] });
  assert.equal(app.value('db.templates.filter(t=>t.archived).length'),4);
  assert.equal(app.value('db.templates.filter(t=>!t.archived).length'),4);
  app.run("toggleTemplateArchive('tpl-oct26-upper');startSession('tpl-oct26-upper')");
  const entries=app.value('state.session.entries');
  assert.equal(entries.reduce((n,e)=>n+e.sets.length,0),23);
  assert.equal(entries[0].sets[0].weight,80);
  assert.equal(entries.at(-1).sets[0].weight,0);
});

test('nutrition : les menus et portions sont consultables sans suivi de la consommation',()=>{
 const journal={'2026-04-04':[{name:'Repas',values:[100,10,20,0]}]};
 const app=boot({...historical,journal});
 for(let i=0;i<5;i++){
  const [k,p,g,l]=app.value('totalValues(planned('+i+').map(n=>values(RECIPES[n][1])))');
  assert.ok(k>2970&&k<3030&&p>=155&&p<=165&&l<90&&g>380);
 }
 assert.doesNotMatch(app.element('v-seance').innerHTML,/kcal aujourd/);
 for(const [i,count] of [[0,12],[1,11],[2,30],[3,12]]){
  app.run('state.foodTab='+i+';go("nutrition")');
  const html=app.element('v-nutrition').innerHTML;
  assert.equal((html.match(/class="dish"/g)||[]).length,count);
  assert.doesNotMatch(html,/journal|aujourd’hui|restantes|Aliments|Saisie libre/i);
  assert.match(html,/kcal/);
 }
 app.run('state.foodTab=0;state.lean=true;renderNutrition();portionSheet(0)');
 assert.doesNotMatch(app.element('v-nutrition').innerHTML,/Skyr et chocolat noir/);
 assert.doesNotMatch(app.element('sheet').innerHTML,/journal/i);
 app.element('food0').value='120';app.element('food1').value='100';
 app.run('refreshMeal()');
 assert.match(app.element('preview').innerHTML,/162 kcal/);
 app.element('food1').value='0';app.run('refreshMeal();closeSheet();save()');
 assert.match(app.element('preview').innerHTML,/108 kcal/);
 assert.deepEqual(app.stored().journal,journal);
 assert.equal(app.value('validBackup(db)'),true);
});

const scaleCSV='Date,"Weight (kg)","Fat mass (kg)","Bone mass (kg)","Muscle mass (kg)","Hydration (kg)",Comments\r\n'+
 '"2026-04-18 07:15:17",75,12,3,60,44,"note, ""privée""\nexemple"\r\n'+
 '"2026-04-18 06:55:00",76,,,,,\r\n'+
 '"2026-04-19 08:04:00",74.2,,,,,\r\n'+
 '"2026-02-31 09:00:00",72,,,,,';
test('Withings : une seule pesée par date, dernière heure, unités et commentaires',()=>{
 const app=boot(),r=app.value('parseWeighIns('+JSON.stringify(scaleCSV)+')');
 assert.deepEqual(r,{invalid:1,repeated:1,entries:[
  {date:'2026-04-18',weight:75,fat:16,bone:3,muscle:60,muscleUnit:'kg',water:44},
  {date:'2026-04-19',weight:74.2}
 ]});
});
test('Withings : décimales françaises, pourcentages, livres et unités inconnues',()=>{
 const a=boot(),read=s=>a.value('parseWeighIns('+JSON.stringify(s)+').entries[0]');
 assert.deepEqual(read('\uFEFFDate;Poids (kg);Masse grasse (%);Masse musculaire (kg)\n15/07/2026 9:32;70,5;12,4;56,72'),{date:'2026-07-15',weight:70.5,fat:12.4,muscle:56.72,muscleUnit:'kg'});
 assert.equal(read('Date,Weight (lb)\n2026-07-15,150').weight,68.04);
 assert.throws(()=>read('Date,Weight (oz)\n2026-07-15,2000'));
 assert.throws(()=>read('Date,Weight (kg)\n2026-07-15,abc'));
});
test('Withings : aperçu, annulation et réimport sans doublon',async()=>{
 const app=boot(historical);
 const before=app.value('db.body');
 app.run('go("corps");withingsHelp()');
 await app.run('loadWeighIns({files:[{name:"weight.csv",text:async()=>'+JSON.stringify(scaleCSV)+'}]})');
 assert.match(app.element('sheet').innerHTML,/2 à ajouter/);
 assert.doesNotMatch(app.element('sheet').innerHTML,/privée/);
 app.run('closeSheet();confirmWeighIns()');assert.deepEqual(app.value('db.body'),before);
 const load='previewWeighIns(parseWeighIns('+JSON.stringify(scaleCSV)+'));confirmWeighIns()';
 app.run(load);
 assert.equal(app.stored().body.entries.length,3);
 assert.deepEqual(app.stored().sessions,historical.sessions);
 assert.equal(app.value('validBackup(db)'),true);
 assert.match(app.element('v-corps').innerHTML,/Masse hydrique/);
 const saved=app.stored();
 app.run(load);assert.deepEqual(app.stored(),saved);
});
test('Withings : les mesures déjà remplies et les zones sont conservées',()=>{
 const a=boot();
 const prev=[{date:'2026-01-03',weight:75,fat:14,regions:{legL:10}},{date:'2026-01-04',weight:77}];
 const rows=prev.map(r=>({date:r.date,weight:75,fat:15,muscle:61,muscleUnit:'kg'}));
 const out=a.value('mergeWeighIns('+JSON.stringify(prev)+','+JSON.stringify(rows)+')');
 assert.equal(out.conflicts,1);assert.equal(out.completed,1);
 assert.deepEqual(out.entries,[{...prev[0],muscle:61,muscleUnit:'kg'},prev[1]]);
});


test('circuit : poids du corps, secondes et minutes enregistrés sans faux 1RM', () => {
  const app = boot();
  app.run("db.templates.push(OCTOBER[3]); startSession('tpl-oct26-circuit');setField(0,0,'reps','12');setField(3,0,'reps','12.5');setField(4,0,'reps','40');saveSession()");
  const entries = app.stored().sessions[0].entries;
  assert.deepEqual(entries.map(e=>e.name), ['Pompes','Escalier','Gainage planche']);
  assert.equal(app.value("exerciseHistory('Pompes')[0].sets[0].reps"), 12);
  assert.equal(app.value("exerciseHistory('Escalier')[0].unit"), 'minutes');
  assert.equal(app.value("exerciseHistory('Gainage planche')[0].unit"), 'seconds');
  assert.equal(app.value("exVolume([{weight:50,reps:40}],'seconds')"), 0);
  for (const name of ['Pompes','Escalier','Gainage planche']) {
    app.run(`state.statsEx=${JSON.stringify(name)};renderStats()`);
    const rendered = app.element('v-stats').innerHTML;
    assert.ok(!rendered.includes('1RM'), name);
    assert.ok(!rendered.includes('NaN'), name);
  }
});

test('ancien gainage : données intactes et affichage en secondes', () => {
  const app = boot(historical);
  assert.equal(app.value("exerciseHistory('Gainage planche')[0].unit"), 'seconds');
  app.run("state.statsEx='Gainage planche';renderStats()");
  assert.match(app.element('v-stats').innerHTML,/Actuel[\s\S]*?>45<span[^>]*> s<\/span>/);
  assert.deepEqual(app.stored().sessions, historical.sessions);
});

test('import ancien : programme ajouté et marqueur conservé dans la sauvegarde', () => {
  const app = boot();
  app.run(`db=Object.assign(structuredClone(DEFAULT_DB),${JSON.stringify(historical)});seedProgram();save()`);
  assert.deepEqual(app.stored().sessions, historical.sessions);
  assert.equal(app.stored().templates.filter(t=>t.id.startsWith('mass-')).length, 4);
  assert.equal(app.stored().programVersions.length, 1);
});

function updateMock(){
  let messages=0,reloads=0,updates=0;
  const events={};
  const registration={waiting:{postMessage: msg=>{assert.equal(msg.type,'SKIP_WAITING');messages++;}},installing:null,update:async()=>{updates++;},addEventListener(){}};
  const navigator={onLine:true,serviceWorker:{controller:{},register:async(url,opts)=>{assert.equal(url,'sw.js');assert.equal(opts.updateViaCache,'none');return registration;},addEventListener:(event,callback)=>{events[event]=callback;}}};
  return {navigator,registration,events,reload:()=>reloads++,counts:()=>({messages,reloads,updates})};
}

test('mise à jour : détection, application choisie et conservation de la sauvegarde', async()=>{
  const mock=updateMock();
  const app=boot(historical,mock);
  const before=app.stored();
  await app.run('checkAppUpdate(true)');
  assert.equal(app.element('app-update').hidden,false);
  await app.run('applyAppUpdate()');
  assert.equal(mock.counts().messages,1);
  mock.events.controllerchange();
  assert.equal(mock.counts().reloads,1);
  assert.deepEqual(app.stored(),before);
});

test('mise à jour : une nouvelle séance saisie bloque le rechargement', async()=>{
  const mock=updateMock();const app=boot(null,mock);
  app.run("startSession('mass-1');setField(0,0,'weight','80');setField(0,0,'reps','6')");
  await app.run('applyAppUpdate()');
  assert.equal(mock.counts().messages,0);
  assert.equal(mock.counts().reloads,0);
  assert.equal(app.value('state.session.entries[0].sets[0].reps'),6);
  app.run('saveSession()');
  await app.run('applyAppUpdate()');mock.events.controllerchange();
  assert.equal(mock.counts().reloads,1);
  assert.equal(app.stored().sessions[0].entries[0].sets[0].reps,6);
});

test('mise à jour : modification de séance ancienne et formulaire ouverts protégés', async()=>{
  const mock=updateMock();const app=boot(historical,mock);
  app.run("openSession('history');setField(0,0,'reps','7')");
  await app.run('applyAppUpdate()');
  assert.equal(mock.counts().messages,0);
  app.run('saveSession();openBodyEntry()');
  await app.run('applyAppUpdate()');
  assert.equal(mock.counts().messages,0);
  app.run('closeSheet()');
  await app.run('applyAppUpdate()');
  assert.equal(mock.counts().messages,1);
});

test('mise à jour : hors ligne, la sauvegarde est conservée et aucun rechargement imposé', async()=>{
  const mock=updateMock();mock.navigator.onLine=false;
  const app=boot(historical,mock);const before=app.stored();
  await app.run('checkAppUpdate(true)');
  assert.equal(mock.counts().updates,0);
  assert.equal(mock.counts().reloads,0);
  assert.deepEqual(app.stored(),before);
});

test('mode guidé : charge, validation, repos automatique, correction et bilan',()=>{
  const a=boot();
  a.run('db.manualWeek=1;startSession("mass-1")');
  assert.match(a.element('v-seance').innerHTML,/Valider la série/);
  assert.equal(a.value('doneCount(state.session)'),0);
  a.run("bump('weight',2.5);bump('reps',1);validateSet()");
  assert.equal(a.value('state.slot'),1);
  assert.equal(a.value('state.input.weight'),80);
  assert.equal(a.value('endTime>Date.now()'),true);
  a.run("switchMove(0,0);bump('reps',1);validateSet();go('nutrition');go('seance')");
  assert.equal(a.value('state.session.entries[0].sets[0].reps'),8);
  a.run("validateSet();validateSet()");
  assert.equal(a.value('state.focus'),1);
  a.run('reviewWorkout()');
  assert.match(a.element('sheet').innerHTML,/3 séries validées/);
  a.run('saveSession()');
  assert.equal(a.stored().sessions[0].entries.length,1);
  assert.equal(a.stored().sessions[0].entries[0].sets.length,3);
  assert.equal(a.value('validBackup(db)'),true);
});
test('mode guidé : séance libre et reprise du brouillon',()=>{
  const a=boot();
  a.run("startSession(null);addExerciseToSession('Tractions');validateSet();closeSheet();extraSet();changeAmount('reps',9);state.session=null;resume()");
  assert.equal(a.value('state.input.reps'),9);
  assert.equal(a.value('doneCount(state.session)'),1);
  a.run('validateSet();saveSession();resume()');
  assert.equal(a.value('state.session'),null);
  assert.equal(a.stored().sessions[0].entries[0].sets[1].reps,9);
});
test('mode guidé : ne pas valider une charge manquante ou une série non faite',()=>{
  const a=boot();
  a.run('startSession("mass-2");switchMove(2);validateSet()');
  assert.equal(a.value('doneCount(state.session)'),0);
  a.run('switchMove(0);validateSet();removeCurrent();reviewWorkout();saveSession()');
  assert.equal(a.stored().sessions[0].entries[0].sets.length,1);
});

// Les scénarios de hausse comparent deux entraînements espacés de 72 h.
function recover(a){
  a.run(`{
   const prev=db.sessions.at(-1),delta=72*recHour;
   prev.startedAt-=delta;prev.endedAt-=delta;prev.date=recDay(prev.startedAt);
   for(const e of prev.entries)for(const v of e.sets)v.validatedAt-=delta;
   save()
  }`);
}
function train(a,id,index,results){
  a.run(`startSession('mass-${id}');switchMove(${index})`);
  for(const [weight,reps] of results){
    a.run(`changeAmount('weight',${weight});changeAmount('reps',${reps});validateSet()`);
  }
  a.run('reviewWorkout()');
}

test('progression : 3 × 8 à 77,5 puis 80 kg, une seule hausse et aucune série fictive',()=>{
  const a=boot(historical);
  train(a,1,0,Array(3).fill([77.5,8]));
  assert.match(a.element('sheet').innerHTML,/80 kg/);
  a.run('saveSession()');recover(a);a.run('go("prog")');
  assert.match(a.element('v-prog').innerHTML,/80 kg · Repos 3 min/);
  const b=boot(a.stored());
  b.run('startSession("mass-1");render();render()');
  assert.deepEqual(b.value('state.input'),{weight:80,reps:6});
  assert.equal(b.value('doneCount(state.session)'),0);
  assert.deepEqual(b.value('db.sessions[0]'),historical.sessions[0]);
  assert.equal(b.value('db.sessions[1].entries[0].auto===undefined'),true);
  b.run('validateSet();saveSession();startSession("mass-1")');
  assert.equal(b.value('state.input.weight'),80);
});

test('progression : une seule répétition supplémentaire sur la série la plus faible',()=>{
  const a=boot();
  train(a,1,0,[[77.5,8],[77.5,7],[77.5,6]]);
  a.run('saveSession()');recover(a);a.run('startSession("mass-1")');
  for(const n of [8,7,7]){
    assert.deepEqual(a.value('state.input'),{weight:77.5,reps:n});
    a.run('validateSet()');
  }
  a.run('saveSession()');
  assert.deepEqual(a.value('db.sessions[0].entries[0].sets.map(s=>s.reps)'),[8,7,6]);
});

test('progression : une séance partielle, des charges mixtes ou une série sous la cible empêchent la hausse',()=>{
  for(const sets of [[[70,10],[70,10]],[[75,10],[70,10],[70,10]],[[70,10],[70,10],[70,6]]]){
    const a=boot();
    train(a,2,0,sets);
    a.run('saveSession()');recover(a);a.run('startSession("mass-2")');
    assert.equal(a.value('state.input.weight'),70);
  }
});

test('progression : ne pas ajouter du poids en même temps qu’une troisième série',()=>{
  const a=boot();
  a.run('db.manualWeek=2');
  train(a,1,1,[[50,12],[50,12]]);
  a.run('saveSession()');recover(a);a.run('db.manualWeek=3;startSession("mass-1");switchMove(1)');
  assert.equal(a.value('state.input.weight'),50);
  assert.equal(a.value('state.session.entries[1].sets.length'),3);
});

test('progression : le bilan permet de refuser une hausse même après une réouverture',()=>{
  const a=boot();
  train(a,1,0,Array(3).fill([77.5,8]));
  a.run('toggleHold(0,{setAttribute(){}});saveSession()');recover(a);
  const b=boot(a.stored());
  b.run('startSession("mass-1")');
  assert.deepEqual(b.value('state.input'),{weight:77.5,reps:8});
});

test('progression : paliers individuels, réglage avant et après validation, sauvegarde',()=>{
  const a=boot();
  train(a,1,0,Array(3).fill([77.5,8]));
  a.run('saveSession()');recover(a);a.run('startSession("mass-1");stepSheet()');
  a.element('loadStep').value='1.25';
  a.run('saveStep()');
  assert.equal(a.value('state.input.weight'),78.75);
  assert.match(a.element('v-seance').innerHTML,/78,75 kg/);
  a.run('validateSet();stepSheet()');
  a.element('loadStep').value='0';
  a.run('saveStep()');
  assert.equal(a.value('state.input.weight'),78.75);
  assert.equal(a.value('validBackup(db)'),true);
  assert.equal(boot(a.stored()).value('stepFor("Développé couché barre")'),0);
  assert.equal(a.value('stepFor("Squat libre profond")'),2.5);
});

test('progression : distinguer lest, poids du corps et mouvement partagé entre séances',()=>{
  for(const [id,index,count,reps,weight,nextId,nextIndex,expected] of [
    [3,0,3,10,0,3,0,2.5],[2,5,3,15,0,4,6,0],[1,4,3,18,10,3,4,11],[2,2,4,15,108,2,2,110.5]
  ]){
    const a=boot();
    a.run('db.manualWeek=1');
    train(a,id,index,Array(count).fill([weight,reps]));
    a.run('saveSession()');recover(a);a.run(`startSession("mass-${nextId}");switchMove(${nextIndex})`);
    assert.equal(a.value('state.input.weight'),expected);
  }
});

test('corps : la silhouette reste accessible avant la première pesée',()=>{
 const a=boot();
 a.run('go("corps");selectBody("armR")');
 assert.match(a.element('v-corps').innerHTML,/Bras droit/);
 assert.match(a.element('v-corps').innerHTML,/Nouvelle mesure/);
 assert.equal(a.value('bodyValue({}, "imc")'),null);
});
test('corps : compléter une mesure par zone sans écraser les autres données',()=>{
 const a=boot(historical);
 a.run('go("corps");openBodyEntry("2000-01-15")');
 a.element('bDate').value='2000-01-15';
 a.element('armL').value='4.4';
 a.element('legR').value='10.1';
 a.run('saveBody();selectBody("armL")');
 assert.deepEqual(a.stored().body.entries,[{...historical.body.entries[0],regions:{armL:4.4,legR:10.1}}]);
 assert.equal(a.value('validBackup(db)'),true);
 assert.match(a.element('v-corps').innerHTML,/4,4/);
 const b=boot(a.stored());
 assert.equal(b.value('bodyValue(db.body.entries[0],"legR")'),10.1);
 b.run('db.body.entries[0].regions.legR="abc"');
 assert.equal(b.value('validBackup(db)'),false);
});
test('corps : périodes et unités de muscle sont séparées',()=>{
 const a=boot(historical);
 a.run('db.body.entries.push({date:"2000-01-18",muscle:81,muscleUnit:"%"},{date:"2000-01-21",muscle:41,muscleUnit:"kg"})');
 assert.deepEqual(a.value('bodyData(db.body.entries,"muscle").series.map(x=>x.v)'),[40,41]);
 a.run('state.bodyRange=7');
 assert.equal(a.value('bodyData(db.body.entries,"muscle").series.length'),2);
 a.run('db.body.entries.push({date:"2000-01-22",weight:81})');
 assert.equal(a.value('bodyData(db.body.entries,"muscle").series.length'),1);
 a.run('state.bodyDate="2000-01-18";go("corps");selectBody("muscle")');
 assert.match(a.element('v-corps').innerHTML,/81 % le 18/);
 assert.doesNotMatch(a.element('v-corps').innerHTML,/NaN/);
});
test('corps : enregistrer, corriger et supprimer une mesure',()=>{
 const a=boot(historical);
 a.run('go("corps")');
 for(const [id,value] of Object.entries({bDate:"2000-01-16",bW:"100"}))a.element(id).value=value;
 a.run('saveBody()');
 assert.equal(a.value('bodyValue(db.body.entries[1],"imc")'),25);
 a.element('bW').value="100.5";
 a.run('saveBody()');
 assert.equal(a.stored().body.entries.length,2);
 assert.equal(a.stored().body.entries[1].weight,100.5);
 assert.equal(a.value('validBackup(db)'),true);
 a.run('deleteBody("2000-01-16")');
 assert.deepEqual(a.stored().body,historical.body);
});

test('Withings auto se déclenche après 4 h à Paris, avec temporisation et pause pendant les séances',async()=>{
 const a=boot();
 a.run('const at=Date.parse("2026-07-14T05:30:00Z");scaleUpdate({enabled:true})');
 assert.equal(a.run('scaleAllowed({},at)'),false);
 assert.equal(a.run('scaleAllowed(scalePrefs(),at)'),true);
 assert.equal(a.run('scaleAllowed({...scalePrefs(),tried:at-120000},at)'),false);
 assert.equal(a.run('scaleAllowed({...scalePrefs(),morning:"2026-07-14"},at)'),false);
 assert.equal(a.run('scaleAllowed({...scalePrefs(),error:"auth"},at)'),false);
 assert.equal(a.run('scaleAllowed(scalePrefs(),at-4*3600000)'),false);
 a.run('state.session={};window.location.replace=url=>window.hit=url');
 await a.run('pullScale(true)');
 assert.equal(a.run('window.hit'),undefined);
 a.run('state.session=null;openSheet("Test")');
 await a.run('pullScale(true)');
 assert.equal(a.run('window.hit'),undefined);
});
test('Withings auto complète sans doublons, respecte corrections et suppression, vérifie les mesures',()=>{
 const a=boot();
 a.run('scaleUpdate({enabled:true});const row={date:"2026-07-14",time:"07:30",stamp:Date.parse("2026-07-14T05:30:00Z")/1000,weight:75,muscle:57,fat:20,water:40,bone:3}');
 assert.equal(a.run('applyScale([row])'),1);
 assert.equal(a.run('applyScale([row])'),0);
 assert.equal(a.run('db.body.entries[0].muscleUnit'),"kg");
 assert.equal(a.run('validBackup(db)'),true);
 assert.throws(()=>a.run('applyScale([{...row,fat:500}])'));
 assert.throws(()=>a.run('applyScale([{...row,date:"2026-07-15"}])'));
 assert.equal(a.run('db.body.entries.length'),1);
 a.run('openBodyEntry(row.date);document.getElementById("bDate").value=row.date;document.getElementById("bW").value="76";saveBody()');
 assert.equal(a.run('applyScale([{...row,time:"07:10",stamp:row.stamp-1200}])'),0);
 assert.equal(a.run('db.body.entries[0].weight'),76);
 a.run('deleteBody(row.date);applyScale([row])');
 assert.equal(a.run('db.body.entries.length'),0);
});
test('Withings auto remplace la pesée de nuit par celle du matin et gère le manque de stockage',()=>{
 const a=boot();
 a.run('const day={date:"2026-07-14",time:"07:30",stamp:Date.parse("2026-07-14T05:30:00Z")/1000,weight:74};applyScale([{...day,time:"01:30",stamp:day.stamp-21600,weight:75}]);applyScale([day])');
 assert.equal(a.run('db.body.entries.length'),1);
 assert.equal(a.run('db.body.entries[0].weight'),74);
 a.run('localStorage.setItem=()=>{throw Error("quota")}');
 assert.throws(()=>a.run('applyScale([{...day,fat:20}])'));
 assert.equal(a.run('db.body.entries[0].fat'),undefined);
});
test('Withings auto refuse un transfert invalide et ne sauvegarde aucune clé dans le journal',async()=>{
 const a=boot();
 a.run('window.location.replace=url=>window.hit=url;scaleUpdate({enabled:true});go("corps")');
 await a.run('pullScale(true)');
 assert.match(a.run('window.hit'),/^https:\/\/[^/]+\.chatgpt\.site\/sync\?profil=mass&theme=day&sync=1&pub=[^#]+#pull=/);
 assert.equal(JSON.stringify(a.stored()).includes(a.run('JSON.parse(localStorage.getItem(SCALE_PENDING)).key')),false);
 a.run('window.location.hash="#withings-data=invalid.data.packet";scaleBusy=false');
 await a.run('initScale()');
 assert.equal(a.run('scalePrefs().error'),'unavailable');
 assert.equal(a.run('localStorage.getItem(SCALE_PENDING)'),null);
 assert.equal(a.run('db.body.entries.length'),0);
 a.run('pauseScale()');
 assert.equal(a.run('scalePrefs().enabled'),false);
});

test('cycle du mercredi au mardi, dates ajustées sans effacer un départ personnalisé',()=>{
 const saved=boot().stored();
 assert.equal(saved.start,'2026-12-30');
 saved.start='2026-12-28';delete saved.cycleStartV8;
 const a=boot(saved);
 assert.equal(a.stored().start,'2026-12-30');
 assert.doesNotMatch(a.element('v-seance').innerHTML,/Mercredi|Jeudi|Samedi|Lundi/);
 assert.equal(a.run('cycleStart("2027-01-05")===dayIndex("2026-12-30")'),true);
 assert.equal(a.run('cycleStart("2027-01-06")===dayIndex("2027-01-06")'),true);
 saved.start='2027-01-03';
 assert.equal(boot(saved).stored().start,saved.start);
 a.run('db.start="2026-12-28";save()');
 assert.equal(boot(a.stored()).stored().start,'2026-12-28');
});

test('Body Scan complète les deux cartes et leurs courbes, sans écraser une saisie ni mélanger les zones',()=>{
 const a=boot();
 a.run('const row={date:"2026-07-14",time:"07:30",stamp:Date.parse("2026-07-14T05:30:00Z")/1000,weight:75,muscle:57,fat:20};applyScale([row]);db.body.entries[0].regions={armR:3.5}');
 a.run('const full={...row,regions:{armR:3.61,armL:3.57,torso:30,legR:10,legL:9.9},fatRegions:{armR:0.66,armL:0.7,torso:6,legR:1.55,legL:1.62}}');
 assert.equal(a.run('applyScale([full])'),1);
 assert.equal(a.run('applyScale([full])'),0);
 assert.equal(a.stored().body.entries.length,1);
 assert.equal(a.stored().body.entries[0].regions.armR,3.5);
 assert.equal(a.stored().body.entries[0].regions.armL,3.57);
 a.run('go("corps");selectBody("armR");switchRegions(true)');
 assert.match(a.element('v-corps').innerHTML,/Bras droit · graisse/);
 assert.match(a.element('v-corps').innerHTML,/0,66 kg/);
 a.run('switchRegions(false)');
 assert.match(a.element('v-corps').innerHTML,/3,5 kg/);
 assert.equal(a.run('validBackup(db)'),true);
 assert.throws(()=>a.run('applyScale([{...row,regions:{unknown:4}}])'));
 assert.throws(()=>a.run('applyScale([{...row,fatRegions:{armR:100}}])'));
 a.run('applyScale([{...row,date:"2026-07-15",stamp:row.stamp+86400}]);switchRegions(true)');
 assert.match(a.element('v-corps').innerHTML,/Voir le 14\/07\/2026/);
 assert.equal(a.run('db.body.entries[1].fatRegions'),undefined);
 a.run('db.body.entries[0].fatRegions.legL="abc"');
 assert.equal(a.run('validBackup(db)'),false);
});

test('deux téléphones : le programme complémentaire ne remplace jamais un journal existant',()=>{
 const blocked=boot(historical,{hash:'#recomposition'});
 assert.equal(blocked.run('guestBlocked'),true);
 assert.deepEqual(blocked.stored(),historical);
 assert.match(blocked.element('v-seance').innerHTML,/Ouvrir le profil 2/);
 assert.doesNotMatch(blocked.element('v-seance').innerHTML,/Upper A personnalisé|Historique/);
 assert.equal(blocked.run('db.sessions.length'),0);
 assert.equal(blocked.run('localStorage.getItem(journalKey("recomp"))'),null);
 const a=boot(historical);
 const b=boot(null,{hash:'#recomposition'});
 assert.equal(b.run('recomp'),true);
 assert.equal(b.run('localStorage.getItem("statsstats.db.v1")'),null);
 assert.equal(b.run('db.start===todayISO()'),true);
 assert.ok(b.run('validBackup(db)'));
 assert.deepEqual(b.value('db.templates.map(t=>t.name)'),['Haut du corps','Bas du corps','Full body / cardio','Cardio uniquement']);
 assert.ok(!b.run('validBackup('+JSON.stringify(a.stored())+')'));
 assert.ok(!a.run('validBackup('+JSON.stringify(b.value("db"))+')'));
 assert.notEqual(a.run('draftKey'),b.run('draftKey'));
 assert.notEqual(a.run('SCALE_PREFS'),b.run('SCALE_PREFS'));
 const again=boot(null,{saved:b.dump()});
 assert.equal(again.run('recomp'),true);
 assert.equal(again.run('db.templates.length'),4);
});
test('recomposition : charges personnelles, effort chronométré et rotation indépendante du cardio',()=>{
 const a=boot(null,{hash:'#recomposition'});
 a.run('startSession("rc-upper")');
 assert.equal(a.run('state.input.weight'),null);
 a.run('validateSet()');
 assert.equal(a.run('doneCount(state.session)'),0);
 a.run('for(let i=0;i<3;i++){changeAmount("weight",12);changeAmount("reps",12);validateSet()}saveSession()');
 assert.equal(a.run('proposal(stage(db.templates.find(t=>t.id==="rc-upper")).exercises[0],db.templates.find(t=>t.id==="rc-upper")).weight'),12);
 const rested=boot(null,{saved:a.dump(),hash:'#recomposition'});
 recover(rested);
 assert.equal(rested.run('proposal(stage(db.templates.find(t=>t.id==="rc-upper")).exercises[0],db.templates.find(t=>t.id==="rc-upper")).weight'),12);
 a.run('startSession("rc-cardio");for(let i=0;i<3;i++)validateSet();closeSheet();saveSession()');
 assert.match(a.element('v-seance').innerHTML,/<h1>Bas du corps<\/h1>/);
 a.run('go("stats")');
 assert.match(a.element('v-stats').innerHTML,/30 min/);
 assert.match(a.element('v-stats').innerHTML,/1 \/ 3/);
 assert.equal(a.run('db.sessions[1].entries.every(e=>e.sets.every(v=>v.weight==null))'),true);
 assert.equal(a.run('validBackup(db)'),true);
});
test('profil et menus propres à chaque appareil, le poids de départ ne crée pas de pesée',()=>{
 const a=boot(null,{hash:'#recomposition'});
 a.run('profileSheet()');
 for(const [k,v] of Object.entries({name:'Sam',weight:'67',height:'167',aim:'Endurance',age:'34',protein:'110'}))a.element('profile-'+k).value=v;
 a.run('saveProfile();state.foodTab=2;go("nutrition")');
 assert.match(a.element('v-nutrition').innerHTML,/110 g<\/strong>de protéines/);
 assert.equal(a.run('planned(0).length'),4);
 assert.equal(a.run('db.body.heightCm'),167);
 assert.equal(a.run('db.body.entries.length'),0);
 assert.equal(a.run('validBackup(db)'),true);
 const b=boot(null,{saved:a.dump()});
 assert.equal(b.run('db.profile.name'),'Sam');
 b.run("go('stats')"); assert.match(b.element('v-stats').innerHTML,/Sam<\/b>/);assert.equal(b.run('db.profile.aim'),'Endurance');
});
test('Withings : une autre personne ou un autre compte ne peut pas alimenter le journal',()=>{
 const a=boot(null,{hash:'#recomposition'});
 const data={mode:'recomp',binding:'test-binding',rows:[]};
 a.run('scaleUpdate({enabled:true})');
 assert.throws(()=>a.run('applyLinkedScale('+JSON.stringify({...data,mode:'mass'})+')'),/profile/);
 assert.equal(a.run('applyLinkedScale('+JSON.stringify(data)+')'),0);
 assert.throws(()=>a.run('applyLinkedScale('+JSON.stringify({...data,binding:'other'})+')'),/profile/);
 assert.equal(a.run('scalePrefs().binding'),'test-binding');
 assert.ok(!a.run('JSON.stringify(db).includes("test-binding")'));
});

const gFixture=()=>({
 mode:'mass',binding:'mock-binding',health:{day:'2026-12-30',sleep:25920,hrv:62,battery:52,score:82},
 activities:[{id:'567',date:'2026-12-30',start:Date.parse('2026-12-30T12:05:00Z'),duration:3700,elapsed:3720,avg:111,peak:158,kcal:320,points:[[15,97],[30,115],[50,118]]}]
});
const gSession={id:'haut',name:'Haut A',date:'2026-12-30',startedAt:Date.parse('2026-12-30T12:00:00Z'),endedAt:Date.parse('2026-12-30T13:05:00Z'),
 entries:[{name:'Développé couché barre',sets:[{weight:70,reps:9,validatedAt:Date.parse('2026-12-30T12:05:29Z')}]}]};
test('Garmin • chevauchement unique, affichage de la courbe, marqueurs et conservation des associations',()=>{
 const a=boot(),r=gFixture()
 a.run('db.sessions.push('+JSON.stringify(gSession)+')')
 assert.equal(a.run('applyGarmin('+JSON.stringify(r)+')'),1)
 assert.equal(a.stored().sessions[0].garminId,'567')
 r.activities[0].points=[]
 assert.equal(a.run('applyGarmin('+JSON.stringify(r)+')'),0)
 assert.equal(a.stored().garmin.activities[0].points.length,3)
 a.run('openSession("haut")')
 assert.match(a.element('v-seance').innerHTML,/111 bpm/)
 assert.match(a.element('v-seance').innerHTML,/gGraph/)
 assert.equal(a.run('gMarkers(state.session,db.garmin.activities[0])[0].t'),29)
 a.run('gPair("")')
 assert.equal(a.run('applyGarmin('+JSON.stringify(r)+')'),0)
 a.run('gPair("567");saveSession()')
 assert.equal(a.stored().sessions[0].garminId,'567')
 assert.equal(a.stored().sessions[0].endedAt,gSession.endedAt)
 assert.equal(a.run('validBackup(db)'),true)
 assert.doesNotMatch(JSON.stringify(a.stored()),/mock-binding/)
})
test('Garmin • dates seules, horaires décalés ou ambigus, pas d’association silencieuse',()=>{
 const a=boot(),r=gFixture(),act=r.activities[0]
 for(const sessions of [[{date:gSession.date}],[{...gSession,startedAt:gSession.startedAt-3600000}],[gSession,{...gSession,id:'autre'}]]){
  assert.equal(a.run('attachGarmin('+JSON.stringify(sessions)+','+JSON.stringify(r.activities)+')'),0)
 }
 assert.equal(a.run('attachGarmin(['+JSON.stringify(gSession)+'],'+JSON.stringify([act,{...act,id:'842'}])+')'),0)
})
test('Garmin • refus des données corrompues et des données d’un autre profil',()=>{
 const a=boot(),r=gFixture()
 a.run('applyGarmin('+JSON.stringify(r)+')')
 assert.throws(()=>a.run('applyGarmin('+JSON.stringify({...r,binding:'wrong'})+')'),/profile/)
 r.activities[0].points.push([100,'<script>'])
 assert.throws(()=>a.run('applyGarmin('+JSON.stringify(r)+')'),/format/)
 const b=boot(null,{hash:'#recomposition'})
 assert.equal(b.run('recomp'),true)
 assert.match(b.run('gCard()'),/Body Battery/)
 assert.throws(()=>b.run('applyGarmin('+JSON.stringify(gFixture())+')'),/profile/)
})
test('Garmin • reprise, dernière validation, absence de redirection en séance',async()=>{
 const a=boot()
 a.run('gUpdate({enabled:true});startSession("mass-1");state.input={weight:72.5,reps:8};validateSet()')
 const t=a.run('state.session.entries[0].sets[0].validatedAt')
 assert.ok(Number.isFinite(t))
 await a.run('pullGarmin(true)')
 assert.equal(a.run('scaleBusy'),false)
 a.run('choose(0,0);state.input={weight:72.5,reps:9};validateSet();saveSession()')
 const s=a.stored().sessions[0]
 assert.equal(s.entries[0].sets[0].validatedAt,t)
 assert.ok(s.endedAt>=t&&t>=s.startedAt)
 assert.equal(a.run('gDue({enabled:true,tried:Date.now()},Date.now()+301000)'),true)
 assert.equal(a.run('gDue({enabled:true,tried:Date.now()},Date.now()+1000)'),false)
})


test('Garmin • quatre indicateurs visibles avant la première synchro et en vacances',()=>{
 const a=boot()
 const view=()=>{a.run('go("forme")');return a.element('v-forme').innerHTML}
 for(const title of ['Body Battery','Sommeil','Score de sommeil','VFC nocturne'])assert.ok(view().includes(title))
 a.run('gUpdate({enabled:true})')
 assert.match(view(),/première synchronisation/)
 assert.doesNotMatch(view(),/Dernière synchronisation/)
 const data=gFixture()
 data.health={day:'2026-12-30',sleep:null,battery:null,score:null,hrv:null}
 a.run('applyGarmin('+JSON.stringify(data)+')')
 const html=view()
 assert.equal((html.match(/class="missing"/g)||[]).length,4)
 assert.match(html,/— h —/)
 assert.match(html,/En attente de nouvelles mesures/)
 assert.match(html,/Dernière synchronisation le/)
 assert.doesNotMatch(html,/Actualiser Garmin/)
 assert.doesNotMatch(html,/undefined|NaN/)
})
test('Garmin • les valeurs manquantes restent distinctes des mesures et des erreurs',()=>{
 const a=boot(),r=gFixture()
 r.health.hrv=null
 a.run('applyGarmin('+JSON.stringify(r)+')')
 const card=()=>a.run('gCard()')
 assert.equal((card().match(/class="missing"/g)||[]).length,1)
 assert.match(card(),/Données partielles/)
 assert.match(card(),/Mesures du 30\/12\/2026/)
 assert.match(card(),/7 h 12/)
 a.run('applyGarmin('+JSON.stringify(gFixture())+')')
 assert.doesNotMatch(card(),/class="missing"|Données partielles/)
 assert.match(card(),/62 <span>ms/)
 a.run('gUpdate({error:"unavailable"})')
 assert.match(card(),/Connexion interrompue/)
 assert.match(card(),/Dernière synchronisation le/)
 assert.match(card(),/Body Battery/)
})

test('Réglages • les commandes de connexion et le CSV quittent les vues de suivi',()=>{
 const a=boot()
 for(const active of [false,true]){
  a.run('scaleUpdate({enabled:'+active+'});gUpdate({enabled:'+active+'});go("stats");go("corps");go("forme");settings()')
  const panel=a.element('sheet').innerHTML
  const views=a.element('v-stats').innerHTML+a.element('v-corps').innerHTML+a.element('v-forme').innerHTML
  assert.doesNotMatch(views,/manageScale\(|manageGarmin\(|refreshDevice\(|pullScale\(|pullGarmin\(|withingsHelp\(|scaleOptions\(|garminOptions\(|Suspendre|Importer un CSV/)
  assert.match(views,/Body Battery/)
  assert.match(views,/Nouvelle mesure/)
  if(active)assert.match(views,/Withings · Première synchronisation/)
  assert.match(panel,/Importer un CSV/)
  for(const name of ['Garmin','Withings']){
   assert.ok(panel.includes((active?'Actualiser ':'Connecter ')+name))
   if(active)assert.ok(panel.includes('Gérer '+name))
  }
 }
 a.run('gUpdate({error:"auth"});scaleUpdate({error:"profile"});settings()')
 assert.match(a.element('sheet').innerHTML,/Connecter Garmin/)
 assert.match(a.element('sheet').innerHTML,/Connecter Withings/)
 const b=boot(null,{hash:'#recomposition'})
 b.run('settings()')
 assert.match(b.element('sheet').innerHTML,/Connecter Garmin/)
 assert.match(b.element('sheet').innerHTML,/Connecter Withings/)
})
test('Réglages • les deux boutons ferment la fenêtre et lancent la bonne récupération',async()=>{
 for(const name of ['Garmin','Withings']){
  const a=boot()
  a.run('window.location.replace=url=>window.hit=url;scaleUpdate({enabled:true});gUpdate({enabled:true});go("prog");settings()')
  const action=a.element('sheet').innerHTML.match(new RegExp('onclick="([^"]+)" aria-label="Actualiser '+name+'"'))[1]
  await a.run(action)
  assert.equal(a.run('hasPendingAppChanges()'),false)
  assert.match(a.run('window.hit'),name==='Garmin'?/\/garmin\/sync\?profil=mass&theme=day&sync=1&pub=[^#]+#pull=/:/\.site\/sync\?profil=mass&theme=day&sync=1&pub=[^#]+#pull=/)
  assert.equal(a.run('JSON.parse(localStorage.getItem('+(name==='Garmin'?'G_PENDING':'SCALE_PENDING')+')).tab'),'prog')
  const b=boot()
  b.run('window.location.replace=url=>window.hit=url;scaleUpdate({enabled:true});gUpdate({enabled:true});startSession("mass-1");settings()')
  await b.run(action)
  assert.equal(b.run('window.hit'),undefined)
  assert.equal(b.run('state.session.templateId'),'mass-1')
 }
})
test('Réglages • suspendre une synchronisation sans modifier l’autre',()=>{
 const a=boot()
 a.run('scaleUpdate({enabled:true});gUpdate({enabled:true});settings();garminOptions()')
 assert.match(a.element('sheet').innerHTML,/pauseGarmin\(\)/)
 a.run('pauseGarmin()')
 assert.equal(a.run('gPrefs().enabled'),false)
 assert.equal(a.run('scalePrefs().enabled'),true)
 a.run('gUpdate({enabled:true});settings();scaleOptions();pauseScale()')
 assert.equal(a.run('gPrefs().enabled'),true)
 assert.equal(a.run('scalePrefs().enabled'),false)
})
test('Réglages • rattacher une ancienne séance et la dissocier sans perdre les séries',()=>{
 const a=boot()
 const s={...gSession,startedAt:null,endedAt:null}
 a.run('db.sessions.push('+JSON.stringify(s)+');applyGarmin('+JSON.stringify(gFixture())+');settings()')
 assert.match(a.element('sheet').innerHTML,/Associer les séances/)
 a.run('gPairSheet()')
 assert.match(a.element('sheet').innerHTML,/gPair\('567', 'haut'\)/)
 a.run('gPair("567","haut")')
 assert.equal(a.stored().sessions[0].garminId,'567')
 assert.match(a.element('sheet').innerHTML,/Dissocier cette activité/)
 a.run('closeSheet();go("seance");openSession("haut")')
 assert.match(a.element('v-seance').innerHTML,/111 bpm/)
 assert.doesNotMatch(a.element('v-seance').innerHTML,/gPair\(|Dissocier cette activité/)
 a.run('settings();gPairSheet();gPair("","haut")')
 assert.equal(a.stored().sessions[0].garminId,null)
 assert.equal(a.run('state.session.garminId'),null)
 assert.deepEqual(a.stored().sessions[0].entries,s.entries)
})


test('Récupération • questionnaire facultatif avant les scores, reprise, correction et désactivation',()=>{
 const a=boot()
 a.run('startSession("mass-1")')
 assert.match(a.element('sheet').innerHTML,/Tout va bien/)
 assert.doesNotMatch(a.element('sheet').innerHTML,/\/100|Quadriceps|Récupération musculaire/)
 assert.match(a.element('sheet').innerHTML,/Pectoraux/)
 a.run('recAnswer("pec",2);closeSheet()')
 assert.deepEqual(a.value('state.session.recovery.answers'),{pec:2})
 const resumed=boot(null,{saved:a.dump()})
 assert.equal(resumed.run('state.session.recovery.answers.pec'),2)
 resumed.run('validateSet();saveSession();openSession(db.sessions[0].id);recSurvey(true);recAnswer("pec",1);closeSheet();saveSession()')
 assert.equal(resumed.stored().sessions[0].recovery.answers.pec,1)
 assert.equal(resumed.run('validBackup(db)'),true)
 const b=boot()
 b.run('startSession("mass-2");closeSheet();validateSet();saveSession()')
 assert.deepEqual(b.stored().sessions[0].recovery.answers,{})
 b.run('db.recQuestions=false;startSession("mass-1");switchMove(0,2)')
 assert.equal(b.run('document.getElementById("sheet").classList.contains("show")'),false)
 assert.doesNotMatch(b.element('v-seance').innerHTML,/Répétitions en réserve/)
 b.run('recSurvey(true);recFresh()')
 assert.ok(b.run('state.session.recovery.groups.every(id=>state.session.recovery.answers[id]===0)'))
})
test('Récupération • cinq exercices ciblés, RIR zéro conservé et hausse différée',()=>{
 const anchors=[]
 for(let i=1;i<=4;i++){
  const a=boot()
  a.run('startSession("mass-'+i+'");recFresh()')
  anchors.push(...a.value('state.session.recovery.rir'))
  assert.doesNotMatch(a.element('v-seance').innerHTML,/Répétitions en réserve/)
  a.run('switchMove(0,state.session.entries[0].sets.length-1)')
  assert.match(a.element('v-seance').innerHTML,/Répétitions en réserve/)
 }
 assert.equal(new Set(anchors).size,5)
 const a=boot()
 a.run('db.manualWeek=1;startSession("mass-1");recFresh();for(let i=0;i<3;i++){changeAmount("reps",8);if(i===2)recSetRir(0);validateSet()}saveSession()')
 assert.equal(a.stored().sessions[0].entries[0].sets.at(-1).rir,0)
 recover(a)
 a.run('startSession("mass-1")')
 assert.equal(a.run('state.input.weight'),77.5)
 assert.match(a.run('state.session.entries[0].auto.note'),/échec/)
 assert.equal(a.run('recRecovery(db).rows.pec.log[0].details[0].rir'),0)
})
test('Récupération • séries directes et indirectes, décroissance, sept jours, mouvements inconnus',()=>{
 const a=boot()
 a.run('const now=Date.now();const recData={sessions:[{date:todayISO(),endedAt:now,entries:[{name:"Développé couché barre",sets:[{reps:8},{reps:8},{reps:null}]},{name:"Test inconnu",sets:[{reps:3}]}]}]}')
 assert.equal(a.run('recRecovery(recData,now).rows.pec.score'),80)
 assert.equal(a.run('recRecovery(recData,now).rows.tri.indirect'),1)
 assert.equal(a.run('recRecovery(recData,now+24*recHour).rows.pec.score'),90)
 assert.equal(a.run('recRecovery(recData,now+48*recHour).rows.pec.score'),95)
 assert.deepEqual(a.value('recRecovery(recData,now+168*recHour).rows'),{})
 assert.deepEqual(a.value('recRecovery(recData,now).unmapped'),['Test inconnu'])
 assert.ok(a.run('SEED_TEMPLATES.every(t=>t.exercises.every(e=>recMap(e.name)))'))
 assert.equal(a.run('recMap("Leg curl machine (ischios)").bi'),undefined)
 assert.equal(a.run('recMap("Développé incliné haltères").front'),.75)
})
test('Récupération • Garmin plafonné, mesures absentes, VFC sur des nuits distinctes et compatibilité des exports',()=>{
 const a=boot(),r=gFixture()
 a.run('const now=Date.parse("2026-12-30T12:00Z");const dateAgo=n=>new Date(now-86400000*n).toISOString().slice(0,10)')
 assert.equal(a.run('recContext(null,now).penalty'),0)
 assert.equal(a.run('recContext({health:{day:dateAgo(1),score:10,battery:5}},now).penalty'),0)
 assert.equal(a.run('recContext({health:{day:dateAgo(0),score:10,battery:5}},now).penalty'),8)
 a.run('const r='+JSON.stringify(r)+';for(let i=21;i>0;i--){r.health.day=dateAgo(i);applyGarmin(r);applyGarmin(r)}')
 assert.equal(a.run('db.garmin.nights.length'),21)
 a.run('r.health={day:dateAgo(0),hrv:30};applyGarmin(r)')
 assert.equal(a.run('recContext(db.garmin,now).baseline'),62)
 assert.equal(a.run('recContext(db.garmin,now).penalty'),6)
 assert.equal(a.run('recContext({...db.garmin,nights:db.garmin.nights.slice(1)},now).penalty'),0)
 assert.ok(a.run('validBackup(db)'))
 assert.ok(a.run('validBackup({...db,garmin:{...db.garmin,nights:undefined}})'))
 assert.equal(a.run('validGarmin({...db.garmin,nights:[{day:"2026-11-18",hrv:900}]})'),false)
})
test('Récupération • la calibration dépend des réponses par groupe et ignore les questionnaires passés',()=>{
 const a=boot()
 a.run('const now=Date.now();const fake=(i,answer)=>({date:recDay(now-i*24*recHour),entries:[],recovery:{answers:answer,ask:["pec"],forecast:{pec:[90,90],back:[90,90]},interval:16}});const log=Array.from({length:12},(_,i)=>fake(i*4+1,{pec:2,back:0}))')
 assert.ok(a.run('recLearning(log,now).stats.pec.half>24'))
 assert.equal(a.run('recLearning(log,now).stats.back.half'),24)
 assert.equal(a.run('recLearning(log,now).stats.pec.confidence'),0)
 assert.equal(a.run('recLearning(log,now).stats.back.confidence'),2)
 assert.equal(a.run('recLearning(log,now).phase'),1)
 assert.equal(a.run('recLearning([fake(1,{}),fake(2,{}),fake(3,{})],now).stats.pec.n'),0)
 assert.equal(a.run('recLearning([fake(1,{pec:1}),fake(1,{pec:2})],now).stats.pec.n'),1)
})
test('Récupération • phases, contrôle espacé et absence de mélange entre profils',()=>{
 const a=boot()
 a.run('const now=Date.now();const ids=Object.keys(recNames);const observations=Array.from({length:32},(_,i)=>({date:recDay(now-(i*3+1)*recHour*24),entries:[{name:"Squat libre profond",sets:[{weight:70,reps:9}]}],templateId:"t",recovery:{answers:Object.fromEntries(ids.map(k=>[k,0])),ask:ids,rir:[],forecast:Object.fromEntries(ids.map(k=>[k,[90,90]])),interval:17}}));const sample={startedAt:now,date:todayISO(),templateId:"t",entries:observations[0].entries}')
 assert.equal(a.run('recLearning(observations,now).phase'),2)
 assert.equal(a.run('recPlan(sample,{sessions:observations}).ask.length'),0)
 assert.equal(a.run('recPlan(sample,{sessions:observations,garmin:{health:{day:todayISO(),score:40}}}).ask.length'),1)
 assert.equal(a.run('recLearning(observations,now+17*recHour*24).checkDue'),true)
 const b=boot(null,{hash:'#recomposition'})
 b.run('startSession("rc-upper");go("forme");settings()')
 assert.ok(b.run('state.session.recovery.ask.includes("pec")'))
 assert.match(b.element('v-forme').innerHTML,/recCard/)
 assert.match(b.element('sheet').innerHTML,/Questions de récupération/)
 assert.equal(b.run('recRecovery(db).learn.phase'),0)
})
test('Récupération • carte, 12 groupes, détail des mesures et validation des sauvegardes',()=>{
 const a=boot()
 a.run('startSession("mass-1");recFresh();validateSet();saveSession();go("forme");recOpen()')
 assert.match(a.element('v-forme').innerHTML,/recFigures/)
 assert.equal((a.element('sheet').innerHTML.match(/<details data-rec-detail=/g)||[]).length,12)
 assert.match(a.element('sheet').innerHTML,/Confiance faible/)
 assert.doesNotMatch(a.element('sheet').innerHTML,/undefined|NaN/)
 assert.ok(a.run('validBackup(db)'))
 a.run('db.sessions[0].recovery.answers.pec=44')
 assert.equal(a.run('validBackup(db)'),false)
})


test('fiche remplie dans le mauvais programme : confirmation puis réouverture depuis l’icône',()=>{
 const original=boot();
 original.run('db.profile={name:"Test",aim:"Endurance"};db.body.heightCm=171;save()');
 const before=original.stored();
 let link;
 const gate=boot(null,{saved:original.dump(),search:'?profil=recomposition',replace:u=>link=u,confirm:()=>false});
 assert.equal(gate.run('awaitingChoice'),true);
 assert.doesNotMatch(gate.element('v-seance').innerHTML,/Historique|Dernière pesée|Démarrer/);
 gate.run("chooseSpace('recomp')");
 assert.equal(link,'./index.html');
 const app=boot(null,{saved:gate.dump(),search:'?profil=recomposition'});
 assert.equal(app.run('db.profile'),undefined);
 assert.equal(app.run('db.body.heightCm'),null);
 assert.deepEqual(app.stored(),before);
 const icon=boot(null,{saved:app.dump()});
 assert.equal(icon.run('recomp'),true);
 assert.equal(icon.run('db.sessions.length'),0);
 assert.deepEqual(icon.value('db.templates.map(t=>t.name)'),['Haut du corps','Bas du corps','Full body / cardio','Cardio uniquement']);
 assert.ok(icon.run('db.templates.every(t=>t.exercises.every(e=>!e.load))'));
 assert.deepEqual(icon.stored(),before);
 assert.equal(icon.run('validBackup({...db,templates:[{id:"mass-1",exercises:[]}]})'),false);
 assert.equal(icon.run('validBackup({...db,sessions:[{templateId:"mass-1",entries:[]}]})'),false);
});
test('première installation sans lien : choix avant la création du journal',()=>{
 for(const space of ['mass','recomp']){
  const a=boot(null,{fresh:true});
  assert.equal(a.run('firstVisit'),true);
  assert.deepEqual(a.dump(),[]);
  assert.match(a.element('v-seance').innerHTML,/Qui s’entraîne/);
  a.run('chooseSpace("'+space+'")');
  const icon=boot(null,{saved:a.dump()});
  assert.equal(icon.run('activeSpace'),space);
  assert.equal(icon.run('db.templates.length'),4);
 }
});
test('réglages et retours Withings conservent les deux espaces',()=>{
 let dest;
 const a=boot(historical,{replace:u=>dest=u});
 a.run('settings()');
 assert.match(a.element('sheet').innerHTML,/Changer de profil/);
 a.run('chooseSpace("recomp")');
 assert.equal(dest,'./index.html');
 const b=boot(null,{saved:a.dump(),replace:u=>dest=u});
 b.run('db.profile={name:"Test",aim:"Objectif"};save();chooseSpace("mass")');
 assert.equal(dest,'./index.html');
 const c=boot(null,{saved:b.dump()});
 assert.deepEqual(c.stored().sessions,historical.sessions);
 const gate=boot(null,{saved:c.dump(),hash:'#withings-enable-recomp',replace:u=>dest=u});
 gate.run('chooseSpace("recomp")');
 assert.equal(dest,'./index.html');
 const again=boot(null,{saved:gate.dump()});
 assert.equal(again.run('db.profile.name'),'Test');
 assert.equal(again.run('db.sessions.length'),0);
});
test('l’ancien outil public ne contient plus de données ni de code d’import',()=>{
 const retired=fs.readFileSync(path.join(__dirname,'../add-sessions.html'),'utf8');
 assert.doesNotMatch(retired,/<script|localStorage|20\d\d-\d\d-\d\d/);
});
test('fiche sans activité : reprise explicite sur le deuxième profil uniquement',()=>{
 const original=boot();
 original.run('db.profile={name:"Essai",weight:62,age:32,aim:"Endurance"};db.body.heightCm=170;save()');
 const gate=boot(null,{saved:original.dump()});
 assert.equal(gate.run('awaitingChoice'),true);
 gate.element('person-mass').value='Autre';
 gate.element('person-recomp').value='Essai';
 gate.run("chooseSpace('recomp')");
 const icon=boot(null,{hostname:'example.test',saved:gate.dump()});
 assert.equal(icon.run('db.profile.name'),'Essai');
 assert.equal(icon.run('db.body.heightCm'),170);
 assert.equal(icon.run('validBackup(db)'),true);
 assert.equal(icon.run('db.profile.protein'),100);
 assert.equal(icon.stored().profile,undefined);
 assert.equal(icon.stored().body.heightCm,null);
 icon.run("go('stats')"); assert.match(icon.element('v-stats').innerHTML,/Essai<\/b>/);
 icon.run('go("prog")');
 assert.match(icon.element('v-prog').innerHTML,/Full body/);
 assert.doesNotMatch(icon.element('v-prog').innerHTML,/Haut A|Bas B/);
 assert.equal(boot({...historical,profile:{name:'Déjà actif'}}).run('transferable()'),false);
});
test('deux prénoms sur le même téléphone et deux journaux indépendants',()=>{
 const setup=boot(null,{fresh:true});
 setup.element('person-mass').value='Alpha';
 setup.element('person-recomp').value='Bêta';
 setup.run("chooseSpace('mass')");
 const a=boot(null,{saved:setup.dump()});
 a.run("go('stats')"); assert.match(a.element('v-stats').innerHTML,/Alpha<\/b>/);
 assert.match(a.element('v-stats').innerHTML,/Bêta<\/b>/);
 assert.doesNotMatch(a.element('v-seance').innerHTML,/Activer Recomposition/);
 a.run('db.body.entries.push({date:"2026-12-01",weight:79});save();scaleUpdate({binding:"wa"});gUpdate({binding:"ga"});chooseSpace("recomp")');
 const b=boot(null,{saved:a.dump()});
 assert.equal(b.run('db.profile.name'),'Bêta');
 assert.deepEqual(b.value('db.body.entries'),[]);
 assert.deepEqual(b.value('gPrefs()'),{});
 assert.deepEqual(b.value('scalePrefs()'),{});
 const fixture={...gFixture(),mode:'recomp',binding:'gb'};
 b.run('db.sessions.push('+JSON.stringify(gSession)+');save();scaleUpdate({binding:"wb"})');
 assert.equal(b.run('applyGarmin('+JSON.stringify(fixture)+')'),1);
 assert.equal(b.run('validBackup(db)'),true);
 assert.match(b.run('gDetail(db.sessions[0])'),/Fréquence cardiaque/);
 assert.throws(()=>b.run('applyGarmin('+JSON.stringify({...fixture,binding:'wrong'})+')'),/profile/);
 b.run('chooseSpace("mass")');
 const again=boot(null,{saved:b.dump()});
 assert.equal(again.run('db.profile.name'),'Alpha');
 assert.equal(again.run('db.sessions.length'),0);
 assert.equal(again.run('db.garmin'),undefined);
 assert.equal(again.run('db.body.entries[0].weight'),79);
 assert.equal(again.run('gPrefs().binding'),'ga');
 assert.equal(again.run('scalePrefs().binding'),'wa');
 again.run('chooseSpace("recomp")');
 const resumed=boot(null,{saved:again.dump()});
 assert.equal(resumed.run('db.sessions[0].garminId'),'567');
 assert.equal(resumed.run('gPrefs().binding'),'gb');
 assert.equal(resumed.run('scalePrefs().binding'),'wb');
});
test('retours de connexion et déconnexions restent liés au profil demandé',async()=>{
 for(const id of ['mass','recomp']){
  const a=boot(null,{saved:[['statsstats.space.v1',id]]});
  const other=id==='mass'?'-recomp':'';
  a.run('scaleUpdate({enabled:true});gUpdate({enabled:true})');
  for(const kind of ['garmin','withings']){
   await a.run('window.location.hash="#'+kind+'-off'+other+'";initScale()');
   assert.equal(a.run('scalePrefs().enabled&&gPrefs().enabled'),true);
   assert.equal(a.run('relayURL("'+(kind==='garmin'?'/garmin':'/')+'",true).endsWith("?profil='+id+'&theme=day&sync=1")'),true);
  }
  a.run('localStorage.setItem(G_PENDING,"{}");window.location.hash="#garmin-profile-'+id+'"');
  await a.run('initScale()');
  assert.equal(a.run('gPrefs().error'),'profile');
  assert.equal(a.run('scalePrefs().error'),undefined);
 }
});
test('pas de bascule pendant la saisie et pas de mélange entre onglets',()=>{
 const a=boot();
 a.run('startSession("mass-1");chooseSpace("recomp")');
 assert.equal(a.run('localStorage.getItem(spaceKey)'),'mass');
 a.run('localStorage.setItem(spaceKey,"recomp")');
 assert.throws(()=>a.run('applyGarmin('+JSON.stringify(gFixture())+')'),/profile/);
 assert.throws(()=>a.run('applyLinkedScale({mode:"mass",binding:"w",rows:[]})'),/profile/);
});

test('édition locale des deux prénoms sur une installation existante',()=>{
 const a=boot(historical);
 a.run('settings();nameProfiles()');
 a.element('label-mass').value='Jules';
 a.element('label-recomp').value='Léa';
 a.run('saveNames()');
 a.run("go('stats')"); assert.match(a.element('v-stats').innerHTML,/Jules<\/b>/);
 assert.match(a.element('v-stats').innerHTML,/Léa<\/b>/);
 assert.equal(a.run('JSON.stringify(db).includes("Léa")'),false);
 a.run('chooseSpace("recomp")');
 const b=boot(null,{saved:a.dump()});
 assert.equal(b.run('db.profile.name'),'Léa');
 assert.deepEqual(b.stored().sessions,historical.sessions);
 assert.equal(b.run('JSON.stringify(db).includes("Jules")'),false);
 assert.equal(b.run('validBackup(db)'),true);
});

test('Réglages v18 • Garmin au premier plan sur les deux profils, avant et après connexion',()=>{
 for(const id of ['mass','recomp']){
  const a=boot(null,{saved:[['statsstats.space.v1',id]],search:'?vue=connexions&v=16',hostname:'example.test'});
  const panel=a.element('sheet');
  assert.ok(panel.classList.contains('show'));
  assert.match(panel.innerHTML,/v2\.6\.5 · Studio/);
  assert.match(panel.innerHTML,/Connecter Garmin/);
  assert.match(panel.innerHTML,/Connecter Withings/);
  assert.ok(panel.innerHTML.indexOf('Connecter Garmin')<panel.innerHTML.indexOf('Modifier les prénoms'));
  a.run('window.location.assign=u=>window.hit=u;manageGarmin()');
  assert.equal(a.run('window.hit'),a.run('SCALE_ORIGIN')+'/garmin?profil='+id+'&theme=day');
  a.run('gUpdate({enabled:true});settings()');
  assert.match(panel.innerHTML,/Actualiser Garmin/);
  a.run('closeSheet();go("stats");recOpen()');
  assert.match(panel.innerHTML,/Indice expérimental sur 100/);
  assert.equal((panel.innerHTML.match(/<details data-rec-detail=/g)||[]).length,12);
  assert.equal(a.run('Object.keys(recRecovery(db).rows).length'),0);
 }
});
test('Recomposition • exercices reconnus, gainage, ressenti et répétitions en réserve',()=>{
 const a=boot(null,{hash:'#recomposition'});
 assert.ok(a.run('db.templates.flatMap(t=>t.exercises).filter(e=>entryUnit(e)!=="minutes").every(e=>recMap(e.name))'));
 assert.deepEqual(a.value('recMap("Développé assis machine")'),{pec:1,tri:.5,front:.5});
 a.run('startSession("rc-upper")');
 assert.match(a.element('sheet').innerHTML,/Pectoraux/);
 assert.match(a.element('sheet').innerHTML,/Tout va bien/);
 a.run('recAnswer("pec",1);closeSheet();switchMove(0,2)');
 assert.match(a.element('v-seance').innerHTML,/Répétitions en réserve/);
 a.run('changeAmount("weight",12);changeAmount("reps",10);recSetRir(1);validateSet();reviewWorkout()');
 assert.match(a.element('sheet').innerHTML,/Effort global/);
 a.run('closeSheet();saveSession()');
 assert.equal(a.run('db.sessions[0].recovery.answers.pec'),1);
 assert.equal(a.run('recRecovery(db).rows.pec.log[0].details[0].rir'),1);
 assert.ok(a.run('validBackup(db)'));
 const b=boot(null,{saved:a.dump()});
 assert.equal(b.run('recRecovery(db).rows.pec.score'),89);
 b.run('startSession("rc-lower")');
 assert.match(b.element('sheet').innerHTML,/Quadriceps/);
 b.run('closeSessionView();startSession("rc-full")');
 assert.match(b.element('sheet').innerHTML,/Abdos/);
 const c=boot(null,{hash:'#recomposition'});
 c.run('startSession("rc-cardio");for(let i=0;i<3;i++)validateSet();closeSheet();saveSession()');
 assert.equal(c.run('db.sessions[0].recovery'),undefined);
 assert.deepEqual(c.value('recRecovery(db).unmapped'),[]);
 assert.deepEqual(c.value('recRecovery(db).rows'),{});
 c.run('db.recQuestions=false;startSession("rc-full")');
 assert.deepEqual(c.value('state.session.recovery.ask'),[]);
 assert.deepEqual(c.value('state.session.recovery.rir'),[]);
});
test('Deux profils • scores, VFC, séances et calibration indépendants après un aller-retour',()=>{
 const a=boot();
 const now=Date.parse('2026-12-28T12:00:00Z');
 const seed=(app,answer,hrv,score,sets)=>{
  app.run(`const now=${now};
   const stamp=i=>recDay(now-i*recHour*24);
   for(let i=21;i>=0;i--)applyGarmin({mode:activeSpace,binding:"test-"+activeSpace,activities:[],health:{day:stamp(i),hrv:${hrv},score:${score}}});
   db.sessions=Array.from({length:5},(_,i)=>({id:"s"+i,date:stamp(i),endedAt:now-i*recHour*24,templateId:recomp?"rc-upper":"mass-1",
    entries:i?[]:[{name:recomp?"Développé assis machine":"Développé couché barre",sets:Array.from({length:${sets}},()=>({weight:22,reps:9}))}],
    recovery:{groups:["pec"],phase:0,ask:["pec"],answers:{pec:${answer}},forecast:{pec:[90,90]},interval:16,rir:[]}}));
   save()`);
  assert.ok(app.run('validBackup(db)'));
 };
 seed(a,2,70,44,3);
 a.run('db.recQuestions=false;save();chooseSpace("recomp")');
 const b=boot(null,{saved:a.dump()});
 assert.equal(b.run('db.recQuestions'),undefined);
 assert.equal(b.run('recRecovery(db).learn.count'),0);
 seed(b,0,45,91,1);
 const report=b.value('recRecovery(db,now)');
 assert.equal(report.garmin.baseline,45);
 assert.equal(report.garmin.penalty,0);
 assert.equal(report.learn.stats.pec.half,24);
 assert.equal(report.rows.pec.score,90);
 b.run('chooseSpace("mass")');
 const c=boot(null,{saved:b.dump()});
 assert.equal(c.run('db.recQuestions'),false);
 const first=c.value('recRecovery(db,'+now+')');
 assert.equal(first.garmin.baseline,70);
 assert.equal(first.garmin.penalty,8);
 assert.ok(first.learn.stats.pec.half>24);
 assert.equal(first.rows.pec.score,70);
 assert.deepEqual(first,a.value('recRecovery(db,now)'));
 c.run('chooseSpace("recomp")');
 assert.deepEqual(boot(null,{saved:c.dump()}).value('recRecovery(db,'+now+')'),report);
});

test('Forme • prédiction figée, réponse en un clic, reprise et correction sans modifier les muscles',()=>{
 const a=boot()
 assert.equal(a.run('recRecovery(db).form.score'),null)
 a.run('db.garmin={health:{day:todayISO(),score:50},activities:[]};save();startSession("mass-1")')
 assert.match(a.element('sheet').innerHTML,/physiquement/)
 assert.doesNotMatch(a.element('sheet').innerHTML,/\/100/)
 const before=a.value('state.session.form')
 assert.ok(before.score>0)
 a.run('formAnswer(0)')
 assert.equal(a.element('sheet').classList.contains('show'),false)
 const b=boot(null,{saved:a.dump()})
 assert.deepEqual(b.value('state.session.form'),{...before,answer:0})
 assert.deepEqual(b.value('state.session.recovery.answers'),{})
 b.run('validateSet();saveSession();openSession(db.sessions[0].id);recSurvey(true);formAnswer(4);saveSession()')
 assert.deepEqual(b.stored().sessions[0].form,{...before,answer:4})
 assert.ok(b.run('validBackup(db)'))
 b.run('db.sessions[0].form.answer=5')
 assert.equal(b.run('validBackup(db)'),false)
 b.run('delete db.sessions[0].form.answer;db.sessions[0].form.signals.sleep=1.1')
 assert.equal(b.run('validBackup(db)'),false)
})
test('Forme • exercices libres, cardio et profil 2, aucune série artificielle',()=>{
 for(const [options,id] of [[{},null],[{hash:'#recomposition'},'rc-cardio']]){
  const a=boot(null,options)
  a.run('startSession('+JSON.stringify(id)+')')
  assert.match(a.element('sheet').innerHTML,/En pleine forme/)
  a.run('formAnswer(2)')
  if(!id)a.run('addExerciseToSession("Tractions")')
  a.run('validateSet();saveSession();go("forme")')
  assert.equal(a.run('db.sessions[0].form.answer'),2)
  assert.ok(a.run('recRecovery(db).form.signals.recent>0'))
  assert.match(a.element('v-forme').innerHTML,/Forme générale/)
  if(id)assert.deepEqual(a.value('recRecovery(db).rows'),{})
  assert.ok(a.run('validBackup(db)'))
 }
})
test('Forme • à tonnage égal, le 3×10 à l’échec fatigue plus que le 6×5 facile',()=>{
 const a=boot()
 a.run(`const now=Date.now(), trial=(n,rir,g)=>recRecovery({garmin:g,sessions:[{date:todayISO(),endedAt:now,entries:[
  {name:'Développé couché barre',sets:Array.from({length:n},(_,i)=>({weight:75,reps:30/n,rir:i===n-1?rir:null}))}
 ]}]},now); const easy=trial(6,3),hard=trial(3,0),poor=trial(3,0,{health:{day:todayISO(),score:25,battery:12}})`)
 assert.ok(a.run('hard.rows.pec.score<easy.rows.pec.score && hard.form.signals.recent>easy.form.signals.recent'))
 assert.deepEqual(a.value('hard.rows'),a.value('poor.rows'))
 assert.ok(a.run('poor.form.score<hard.form.score'))
 assert.equal(a.run('hard.form.score-poor.form.score'),30)
})
test('Forme • les nuits sans VFC comptent pour la dette, une synchronisation par date',()=>{
 const a=boot()
 a.run(`const now=Date.now(),day=i=>recDay(now-i*24*recHour),g={activities:[],health:{day:day(0),sleep:28800}}
 for(let i=3;i>=1;i--)for(let j=0;j<2;j++)g.nights=recNights(g,{day:day(i),sleep:18000})
 const report=g=>recRecovery({sessions:[],garmin:g},now).form`)
 assert.equal(a.run('g.nights.length'),4) // aujourd’hui inclus, trois nuits antérieures
 assert.ok(a.run('validGarmin(g) && report(g).score<report({...g,nights:[]}).score'))
 assert.equal(a.run('report({...g,health:{day:day(1),score:20}}).score'),null)
 assert.equal(a.run('recContext(g,now).nights'),0)
 assert.equal(a.run('validGarmin({...g,nights:[{day:day(1),sleep:-1}]})'),false)
})
test('Forme • TRIMP sans FC inventée, références indépendantes par profil',()=>{
 const a=boot()
 assert.equal(a.run('formCardio({avg:130,duration:3600},null,[])'),null)
 assert.equal(a.run('formCardio({avg:130,duration:3600},null,[130,130,130])'),60)
 assert.ok(Math.abs(a.run('formCardio({avg:130,duration:3600},{rest:60,max:200},[])')-30*.64*Math.exp(.96))<.001)
 a.element('pulseRest').value='60';a.element('pulseMax').value='200'
 a.run('savePulse()')
 assert.ok(a.run('validBackup(db)'))
 assert.equal(a.run('validBackup({...db,pulse:{rest:80,max:60}})'),false)
 a.run('chooseSpace("recomp")')
 const b=boot(null,{saved:a.dump()})
 assert.equal(b.run('db.pulse'),undefined)
 assert.equal(b.run('recRecovery(db).form.score'),null)
})
test('Forme • charge habituelle, répétition, pas de séance future',()=>{
 const a=boot()
 a.run(`const now=Date.now(),at=(i,n)=>({date:recDay(now-i*24*recHour),endedAt:now-i*24*recHour,entries:[{name:'Cardio',unit:'minutes',sets:[{reps:n}]}]})
 const log=Array.from({length:50},(_,i)=>at(i,i<7?90:15))
 const calc=sessions=>recRecovery({sessions},now).form`)
 assert.ok(a.run('calc(log).signals.volume>0 && calc(log).signals.repeat>0'))
 assert.deepEqual(a.value('calc(log)'),a.value('calc([at(-1,500),...log])'))
 assert.equal(a.run('calc([at(15,30)]).score'),null)
})
test('Forme • calibration chronologique, performance seule, rejet si échec sur les séances récentes',()=>{
 const a=boot()
 a.run(`const obs=(n,y)=>Array.from({length:n},()=>({s:{form:{base:80,signals:{recent:.2}}},performance:[y]})),fit=rows=>formLearn(rows,{recent:.2})`)
 assert.equal(a.run('fit(obs(11,55)).learned'),false)
 assert.ok(a.run('fit(obs(16,55)).adjust<0 && fit(obs(16,55)).adjust>=-12'))
 assert.equal(a.run('fit([...obs(12,55),...obs(6,95)]).learned'),false)
 assert.ok(a.run('fit(obs(14,95)).adjust>0'))
})

// v18 · API simulée, aucune donnée de compte réelle.
function connected(initial,options={}){
 const app=boot(initial,{...options,simulate:true})
 app.run(`
  localStorage.setItem(authKey,JSON.stringify({id:'owner',slot:activeSpace,access:'simulated',expires:Date.now()+100000}))
  let server={slot:activeSpace,rev:0,sharing:false}, calls=[]
  rpc=async (user,action,p={})=>{
   calls.push(action)
   if(user.slot!==server.slot)throw Error('account')
   if(action==='save'){
    if(server.rev!==p.expected)throw Error('conflict')
    server.rev++;server.journal=p.payload;server.summary=p.summary
   }
   if(action==='share')server.sharing=p.consent
   return {...server}
  }
 `)
 return app
}
test('v18 • photo, deux profils locaux, contrôle du format et suppression',()=>{
 const a=boot(historical)
 a.run('profileSheet()')
 assert.match(a.element('sheet').innerHTML,/Choisir une photo/)
 a.run(`portrait.value="data:image/jpeg;base64,/9j/AAAA";saveProfile()`)
 assert.match(a.run('profileSelector()'),/<img src="data:image\/jpeg/)
 assert.equal(a.run('validBackup(db)'),true)
 for(const s of ['https://example.test/a','data:image/svg+xml;base64,xxxx','data:image/jpeg;base64,/9j/" onload="a']){
  assert.equal(a.run(`validBackup({...db,photo:${JSON.stringify(s)}})`),false)
 }
 a.run('chooseSpace("recomp")')
 const b=boot(null,{saved:a.dump()})
 assert.equal(b.run('db.photo'),undefined)
 assert.equal(b.run('validBackup(db)'),true)
 b.run('chooseSpace("mass")')
 const again=boot(null,{saved:b.dump()})
 again.run('profileSheet();removePortrait();saveProfile()')
 assert.equal(again.stored().photo,undefined)
 assert.deepEqual(again.stored().sessions,historical.sessions)
})
test('v18 • un mauvais compte ne peut pas amorcer la synchronisation',async()=>{
 const a=connected(historical)
 await a.run('server.slot="recomp";syncCloud()')
 assert.deepEqual(a.value('calls'),['status'])
 assert.match(a.run('cloud.error'),/Compte différent/)
 assert.deepEqual(a.stored().sessions,historical.sessions)
})
test('v18 • sauvegarde hors ligne, reprise, lecture distante et révocation',async()=>{
 for(const slot of ['mass','recomp']){
  const a=connected(null,{saved:[['statsstats.space.v1',slot]]})
  await a.run('db.profile={name:"Exemple",aim:""};save();syncCloud()')
  assert.equal(a.run('cloud.error'),'')
  assert.equal(a.run('server.rev'),1)
  await a.run('syncCloud()')
  assert.equal(a.run('server.rev'),1)
  await a.run('navigator.onLine=false;db.body.entries.push({date:"2026-03-01",weight:70});save();syncCloud()')
  assert.equal(a.run('server.rev'),1)
  await a.run('navigator.onLine=true;syncCloud()')
  assert.equal(a.run('server.rev'),2)
  assert.equal(a.run('JSON.parse(server.journal).body.entries.length'),1)
  await a.run('shareCloud(true)')
  assert.equal(a.run('server.sharing'),true)
  await a.run('shareCloud(false)')
  assert.equal(a.run('server.sharing'),false)
  await a.run('server.rev++;server.journal=JSON.stringify({...db,manualWeek:7});syncCloud()')
  assert.equal(a.run('db.manualWeek'),7)
  assert.equal(a.run('cloudBase().rev'),4)
 }
})
test('v18 • en cas de divergence, aucune des deux copies ne remplace l’autre',async()=>{
 const a=connected(historical)
 await a.run('syncCloud()')
 assert.equal(a.run('server.rev'),1)
 await a.run('server.rev++;server.journal=JSON.stringify({...db,manualWeek:2});db.manualWeek=3;save();syncCloud()')
 assert.equal(a.run('cloud.conflict.rev'),2)
 assert.equal(a.run('JSON.parse(server.journal).manualWeek'),2)
 assert.equal(a.stored().manualWeek,3)
 a.run('cloudPanel()')
 assert.match(a.element('sheet').innerHTML,/Privilégier les données du cloud/)
 assert.equal(a.run('cloudDecision(null,"any",2)'),'conflict')
 await a.run('server.rev++;syncCloud(true,"save")')
 assert.equal(a.run('server.rev'),3)
 assert.equal(a.run('JSON.parse(server.journal).manualWeek'),2)
})
test('2.6.5 • fusion des séances et pesées indépendantes, une seule révision et aucun doublon',async()=>{
 for(const slot of ['mass','recomp']){
  const a=connected(null,{saved:[['statsstats.space.v1',slot]]})
  await a.run('syncCloud()')
  await a.run(`const make=(id,date)=>({id,date,entries:[]});const distant=JSON.parse(server.journal);
   distant.sessions.push(make('cloud','2026-12-30'));distant.body.entries.push({date:'2026-12-29',weight:72});
   server.journal=JSON.stringify(distant);server.rev++;
   db.sessions.push(make('phone','2026-12-31'));db.body.entries.push({date:'2026-12-31',weight:73});save();syncCloud()`)
  assert.equal(a.run('cloud.error'),'');assert.equal(a.run('cloud.conflict'),null)
  assert.deepEqual(a.value('db.sessions.map(s=>s.id).sort()'),['cloud','phone'])
  assert.deepEqual(a.value('db.body.entries.map(s=>s.date).sort()'),['2026-12-29','2026-12-31'])
  assert.equal(a.run('server.rev'),3)
  assert.equal(a.run('cloudBase().snapshot===server.journal'),true)
  await a.run('syncCloud();');assert.equal(a.run('server.rev'),3)
 }
})
test('2.6.5 • les suppressions connues ne sont pas ressuscitées et les réglages indépendants sont conservés',async()=>{
 const a=connected(historical)
 await a.run('syncCloud()')
 await a.run(`const d=JSON.parse(server.journal);d.manualWeek=3;d.body.entries.push({date:'2026-12-30',weight:70});server.journal=JSON.stringify(d);server.rev++;
  db.sessions=[];db.body.entries=[];db.autoRest=false;save();syncCloud()`)
 assert.equal(a.run('cloud.conflict'),null);assert.equal(a.run('cloud.error'),'')
 assert.equal(a.run('db.sessions.length'),0);assert.equal(a.run('db.body.entries.length'),1)
 assert.equal(a.run('db.body.entries[0].date'),'2026-12-30');assert.equal(a.run('db.manualWeek'),3);assert.equal(a.run('db.autoRest'),false)
 await a.run('syncCloud()');assert.equal(a.run('server.rev'),3)
})
test('2.6.5 • première fusion sans ancêtre détaillé, différences d’ordre et révision distante sans changement',async()=>{
 const a=connected(historical)
 await a.run('syncCloud()')
 await a.run(`const old=cloudBase();delete old.snapshot;localStorage.setItem(syncKey,JSON.stringify(old));
  const d=JSON.parse(server.journal);d.body.entries.push({date:'2026-12-30',weight:73});server.journal=JSON.stringify(d);server.rev++;
  db.sessions.push({id:'phone',date:'2026-12-31',entries:[]});save();syncCloud()`)
 assert.equal(a.run('cloud.conflict'),null);assert.equal(a.run('cloud.error'),'')
 assert.equal(a.run('db.sessions.length'),2);assert.equal(a.run('db.body.entries.length'),2)
 await a.run(`db=Object.fromEntries(Object.entries(db).reverse());localStorage.setItem(DB_KEY,JSON.stringify(db));db=load();syncCloud()`)
 assert.equal(a.run('cloud.conflict'),null);assert.equal(a.run('server.rev'),3)
 await a.run('server.rev++;db.autoRest=false;save();syncCloud()')
 assert.equal(a.run('cloud.conflict'),null);assert.equal(a.run('server.rev'),5);assert.equal(a.run('JSON.parse(server.journal).autoRest'),false)
})
test('2.6.5 • un conflit réel ne remplace que les valeurs incompatibles',async()=>{
 const a=connected(historical)
 await a.run('syncCloud()')
 await a.run(`let d=JSON.parse(server.journal);d.manualWeek=2;d.body.entries.push({date:'2026-12-30',weight:70});server.journal=JSON.stringify(d);server.rev++;
  db.manualWeek=3;db.sessions.push({id:'phone',date:'2026-12-31',entries:[]});save();syncCloud()`)
 assert.equal(a.run('cloud.conflict.fields'),1);assert.equal(a.run('server.rev'),2);assert.equal(a.run('db.manualWeek'),3)
 await a.run('downloadJournal=()=>{};syncCloud(true,"read")')
 assert.equal(a.run('cloud.error'),'');assert.equal(a.run('cloud.conflict'),null)
 assert.equal(a.run('db.manualWeek'),2);assert.equal(a.run('db.sessions.length'),2);assert.equal(a.run('db.body.entries.length'),2)
 assert.equal(a.run('server.rev'),3)
})
test('2.6.5 • Withings privilégie la mesure importée la plus récente et les corrections manuelles',()=>{
 const a=boot()
 a.run(`const b={...db,body:{...db.body,entries:[{date:'2026-12-30',weight:70,withingsStamp:1}]}},
  l=structuredClone(b),r=structuredClone(b);l.body.entries[0].weight=71;l.body.entries[0].withingsStamp=3;
  r.body.entries[0].weight=72;r.body.entries[0].withingsStamp=2`)
 assert.equal(a.run('mergeCloudJournals(b,l,r).data.body.entries[0].weight'),71)
 a.run('delete r.body.entries[0].withingsStamp')
 assert.equal(a.run('mergeCloudJournals(b,l,r).data.body.entries[0].weight'),72)
 assert.equal(a.run('mergeCloudJournals(b,l,r).conflicts.length'),0)
})
test('2.6.5 • deux importations Garmin conservent les tracés, mesures et nuits sans conflit',()=>{
 const a=boot()
 a.run(`const day='2026-12-31',activity={id:'123',date:day,start:1700000000000,duration:50,elapsed:50,points:[]},
  b={...db,garmin:{health:{day,rest:60},activities:[activity],nights:[],importedAt:1}},l=structuredClone(b),r=structuredClone(b);
  l.garmin.health.battery=78;l.garmin.importedAt=3;l.garmin.activities[0].points=[[0,95]];
  r.garmin.health.battery=30;r.garmin.health.sleep=25000;r.garmin.importedAt=2;r.garmin.activities[0].avg=95;
  r.garmin.nights=[{day:'2026-12-30',rest:59}];const merged=mergeCloudJournals(b,l,r)`)
 assert.equal(a.run('merged.conflicts.length'),0);assert.equal(a.run('validBackup(merged.data)'),true)
 assert.equal(a.run('merged.data.garmin.health.battery'),78);assert.equal(a.run('merged.data.garmin.health.sleep'),25000)
 assert.equal(a.run('merged.data.garmin.activities[0].points.length'),1);assert.equal(a.run('merged.data.garmin.nights.length'),1)
})
test('2.6.5 • concurrence serveur, reprise hors ligne et fusion après nouvel essai',async()=>{
 const a=connected(historical)
 await a.run('syncCloud()')
 await a.run(`navigator.onLine=false;db.autoRest=false;save();syncCloud()`)
 assert.equal(a.run('server.rev'),1);assert.equal(a.stored().autoRest,false)
 await a.run(`navigator.onLine=true;const original=rpc;let raced=false;rpc=async(u,action,p)=>{
  if(action==='save'&&!raced){raced=true;const r=JSON.parse(server.journal);r.body.entries.push({date:'2026-12-30',weight:70});server.journal=JSON.stringify(r);server.rev++}
  return original(u,action,p)
 };syncCloud()`)
 assert.equal(a.run('cloud.error'),'');assert.equal(a.run('cloud.conflict'),null);assert.equal(a.run('server.rev'),3)
 assert.equal(a.run('db.autoRest'),false);assert.equal(a.run('db.body.entries.length'),2)
})
test('2.6.5 • si le quota est insuffisant, conserver les métadonnées et le journal',async()=>{
 const a=connected(historical)
 await a.run(`const original=localStorage.setItem;localStorage.setItem=(key,value)=>{if(key===syncKey&&JSON.parse(value).snapshot)throw Error('quota');original(key,value)};syncCloud()`)
 assert.equal(a.run('cloud.error'),'');assert.equal(a.run('cloudBase().rev'),1);assert.equal(a.run('cloudBase().snapshot'),undefined)
 assert.equal(a.stored().sessions.length,1)
})
test('v18 • consultation séparée, rendu échappé et aucun secret dans le résumé',async()=>{
 const a=connected(historical)
 a.run(`db.profile={name:"<Nom>",aim:"privé"};db.sessions[0].note="confidentiel";save()
 gUpdate({binding:"secret"});scaleUpdate({binding:"secret"})`)
 await a.run('syncCloud()')
 assert.doesNotMatch(a.run('server.journal'),/secret|simulated/)
 assert.doesNotMatch(a.run('JSON.stringify(server.summary)'),/privé|confidentiel|secret|simulated/)
 const before=a.dump()
 await a.run(`server.partner={slot:"recomp",details:server.summary};viewPartner()`)
 const view=a.element('sheet').innerHTML
 assert.match(view,/Consultation · Lecture seule/)
 assert.match(view,/&lt;Nom&gt;/)
 assert.match(view,/80 kg × 6/)
 assert.doesNotMatch(view,/startSession|openSession|manageGarmin|saveProfile|<Nom>/)
 assert.deepEqual(a.dump(),before)
 await a.run('server.partner=null;viewPartner()')
 assert.equal(a.run('cloud.peer'),null)
})
test('v18 • une copie distante attend la fin de la saisie',async()=>{
 const a=connected(historical)
 await a.run('syncCloud()')
 await a.run('server.rev++;server.journal=JSON.stringify({...db,manualWeek:4});state.session={dirty:true};syncCloud()')
 assert.notEqual(a.run('db.manualWeek'),4)
 assert.match(a.run('cloud.error'),/Termine/)
 await a.run('state.session=null;syncCloud()')
 assert.equal(a.run('db.manualWeek'),4)
})

test('v18.1 • le nom privé validé remplace le libellé sans déplacer les historiques',async()=>{
 for(const slot of ['mass','recomp']){
  const a=boot(null,{saved:[['statsstats.space.v1',slot]]})
  assert.equal(a.run('cloudReady'),true)
  a.run('cloudPanel()')
  assert.ok(a.element('sheet').innerHTML.includes('/cloud?profil='+slot))
  const before=a.value('db.templates')
  a.element('cloudEmail').value='example@example.test'
  a.element('cloudPass').value='fixture'
  await a.run(`cloudRequest=async()=>({user:{id:"testing"},access_token:"dummy",refresh_token:"dummy",expires_in:3600})
    rpc=async (u,action,p)=>({slot:activeSpace,first_name:"Élodie",rev:action==="save"?1:0,sharing:false})
    signCloud()`)
  assert.equal(a.run('cloud.error'),'')
  assert.equal(a.run('db.profile.name'),'Élodie')
  assert.deepEqual(a.value('db.templates'),before)
  assert.equal(a.run('cloudBase().rev'),1)
  a.run('renderStats();renderProg();settings()')
  for(const s of ['sheet','v-stats','v-prog']){
   assert.match(a.element(s).innerHTML,/Élodie/)
   assert.doesNotMatch(a.element(s).innerHTML,/Prise de masse|Recomposition/)
  }
  assert.equal(a.element('cloudPass').value,'')
 }
})


test('Garmin v18.2 • import du repos, médiane sur 28 jours, maximum configuré, secours et isolation',()=>{
 const a=boot()
 a.run(`const now=Date.now(),date=i=>recDay(now-i*86400000),sample=(rest,max,binding)=>({mode:activeSpace,binding,activities:[],health:{day:date(0),rest:rest+12},nights:Array.from({length:28},(_,i)=>({day:date(28-i),rest:i===0?rest+20:rest})),heartRateMax:{day:date(0),value:max}})
 db.pulse={rest:65,max:180};applyGarmin(sample(56,198,'cardio-mass'))`)
 assert.equal(a.run('db.garmin.nights.length'),29)
 assert.deepEqual(a.value('pulseReferences(db,now)'),{rest:56,max:198,restSource:'Garmin',maxSource:'Garmin',count:28,autoRest:56,autoMax:198})
 assert.equal(a.run('db.pulse.max'),180)
 assert.ok(a.run('recRecovery(db,now).form.signals.rest>0'))
 assert.deepEqual(a.value('recRecovery(db,now).rows'),{})
 a.run('pulseSettings()');assert.match(a.element('sheet').innerHTML,/56 bpm · Garmin/);assert.match(a.element('sheet').innerHTML,/198 bpm · Garmin/)
 assert.match(a.run('gCard()'),/FC au repos/)
 a.run('applyGarmin({mode:activeSpace,binding:"cardio-mass",activities:[],health:{day:date(0),sleep:24000},nights:[]})')
 assert.equal(a.run('db.garmin.health.rest'),68);assert.equal(a.run('db.garmin.heartRateMax.value'),198);assert.equal(a.run('db.garmin.nights.length'),29)
 assert.ok(a.run('validBackup(db)'))
 assert.throws(()=>a.run('applyGarmin({...sample(56,198,"cardio-mass"),heartRateMax:{day:date(0),value:999}})'),/format/)
 assert.equal(a.run('pulseReferences({...db,garmin:{...db.garmin,heartRateMax:{day:date(43),value:198}}},now).max'),180)
 a.run('chooseSpace("recomp")');const b=boot(null,{saved:a.dump()})
 assert.equal(b.run('db.pulse'),undefined);assert.equal(b.run('db.garmin'),undefined)
 b.run(`const day=recDay(Date.now()),date=i=>recDay(Date.now()-i*86400000);applyGarmin({mode:activeSpace,binding:'cardio-recomp',activities:[],health:{day,rest:75},nights:Array.from({length:7},(_,i)=>({day:date(7-i),rest:69})),heartRateMax:{day,value:185}})`)
 assert.equal(b.run('pulseReferences(db).rest'),69);assert.equal(b.run('pulseReferences(db).max'),185)
 b.run('chooseSpace("mass")');const back=boot(null,{saved:b.dump()})
 assert.equal(back.run('pulseReferences(db).rest'),56);assert.equal(back.run('pulseReferences(db).max'),198)
})
test('Garmin v18.2 • absence de référence, historique insuffisant et secours par champ',()=>{
 const a=boot()
 a.run(`const now=Date.now(),day=recDay(now),g={health:{day,rest:80},nights:[{day:recDay(now-86400000),rest:60}],activities:[],heartRateMax:{day,value:190}};db.pulse={rest:60}`)
 assert.ok(a.run('validBackup(db)'))
 assert.equal(a.run('restReference(g,now).value'),null)
 assert.equal(a.run('pulseReferences({garmin:g,pulse:db.pulse},now).restSource'),'Manuel')
 assert.equal(a.run('pulseReferences({garmin:g,pulse:db.pulse},now).maxSource'),'Garmin')
 assert.equal(a.run('formHealth(g,recContext(g,now),now).rest'),undefined)
 assert.equal(a.run('formCardio({avg:130,duration:3600},pulseReferences({garmin:g},now),[])'),null)
 a.element('pulseMax').value='188';a.element('pulseRest').value='';a.run('savePulse()');assert.deepEqual(a.value('db.pulse'),{max:188})
})

test('nutrition v18.3 : menus selon le profil et le type de journée, plats partagés',()=>{
 const mass=boot(),recomp=boot(null,{hash:'#recomposition'});
 for(const a of [mass,recomp]){
  assert.notDeepEqual(a.value("planned(0,'training')"),a.value("planned(0,'rest')"));
  for(const day of ['training','rest'])for(let i=0;i<5;i++){
   const keys=a.value(`planned(${i},'${day}')`);
   assert.equal(keys.length,a.run('recomp')?4:6);
   for(const k of keys)assert.equal(a.run(`validPortions(${k},mealPortions(${k},'${day}'))`),true);
  }
  a.run('go("nutrition");selectFoodTab(3)');
  assert.equal((a.element('v-nutrition').innerHTML.match(/class="dish"/g)||[]).length,12);
  assert.match(a.element('v-nutrition').innerHTML,/Mêmes plats et ingrédients/);
 }
 assert.deepEqual(mass.value('sharedMeals'),recomp.value('sharedMeals'));
 assert.notDeepEqual(mass.value('mealPortions(13)'),recomp.value('mealPortions(13)'));
 assert.deepEqual(Object.keys(mass.value('mealPortions(13)')).sort(),Object.keys(recomp.value('mealPortions(13)')).sort());
 assert.equal(mass.run('nutritionProtein()'),160);assert.equal(recomp.run('nutritionProtein()'),100);
 assert.equal(mass.run('nutritionEnergy()'),null);assert.equal(recomp.run('nutritionEnergy()'),null);
});
test('nutrition v18.3 : repères et portions par journée, sauvegardés et resynchronisables',()=>{
 const a=boot(null,{hash:'#recomposition'});
 a.run('go("nutrition");nutritionSettings()');
 for(const [k,v] of Object.entries({protein:'112',training:'2200',rest:'2100'}))a.element('nut-'+k).value=v;
 a.run('saveNutritionSettings();selectFoodTab(2);portionSheet(13,2)');
 const initial=a.value('mealPortions(13)');
 for(const [i,v] of Object.values(initial).entries())a.element('food'+i).value=String(v);
 a.element('food0').value='245';a.run('savePortions()');
 assert.equal(a.run('mealPortions(13).rice'),245);
 assert.equal(a.run("mealPortions(13,'rest').rice"),initial.rice);
 assert.equal(a.run('nutritionProtein()'),112);
 assert.match(a.element('v-nutrition').innerHTML,/2[\s\u202f]200 kcal/);
 a.run("selectFoodDay('rest');portionSheet(13)");
 for(const [i,v] of Object.values(initial).entries())a.element('food'+i).value=String(v);
 a.element('food0').value='190';a.run('savePortions()');
 assert.equal(a.run('mealPortions(13).rice'),190);
 assert.equal(a.run("mealPortions(13,'training').rice"),245);
 assert.equal(a.run("nutritionEnergy('rest')"),2100);
 assert.equal(a.run('validBackup(db)'),true);
 assert.equal(a.run('checkedJournal(JSON.stringify(db)).nutrition.energy.rest'),2100);
 assert.equal(a.run('Object.hasOwn(partnerSummary(db),"nutrition")'),false);
 assert.equal(a.run('Object.hasOwn(partnerSummary(db),"profile")'),false);
 const b=boot(null,{saved:a.dump()});
 assert.equal(b.run("mealPortions(13,'training').rice"),245);
 assert.equal(b.run("mealPortions(13,'rest').rice"),190);
 assert.equal(b.run('nutritionProtein()'),112);
 b.run('go("nutrition");portionSheet(13);resetPortions()');
 assert.equal(b.run('mealPortions(13).rice'),initial.rice);
 assert.equal(b.run("mealPortions(13,'rest').rice"),190);
 const mass=boot(null,{saved:[...b.dump().filter(([k])=>k!=='statsstats.space.v1'),['statsstats.space.v1','mass']]});
 assert.equal(mass.run('nutritionEnergy()'),null);
 assert.equal(mass.run('nutritionProtein()'),160);
 assert.equal(mass.run('mealPortions(13).rice'),200);
});
test('nutrition v18.3 : refus des repères et portions mal formés, aucune modification involontaire',()=>{
 const a=boot();
 a.run('go("nutrition");nutritionSettings()');a.element('nut-protein').value='160';a.element('nut-training').value='-1';a.run('saveNutritionSettings()');
 assert.equal(a.run('db.nutrition===undefined'),true);
 for(const n of [{energy:{other:2000}},{energy:{rest:-1}},{portions:{training:{13:{rice:200}}}},{portions:{rest:{['__proto__']:{}}}},{portions:{rest:{999:{rice:123}}}}])assert.equal(a.run(`validNutrition(JSON.parse(${JSON.stringify(JSON.stringify(n))}))`),false);
 a.run('portionSheet(13)');
 for(let i=0;i<4;i++)a.element('food'+i).value='0';
 a.run('savePortions()');assert.equal(a.run('db.nutrition===undefined'),true);
 a.element('food0').value='250';a.run('refreshMeal();closeSheet()');
 assert.equal(a.run('mealPortions(13).rice'),200);
 assert.equal(a.run('db.nutrition===undefined'),true);
});
test('nutrition v18.3 : tendances datées, échantillons suffisants, pas de mélange des unités ni ajustement des repères',()=>{
 const a=boot();
 a.run(`db.body.entries=[
  ...['2026-12-01','2026-12-02','2026-12-03'].map(date=>({date,weight:80,fat:20,muscle:60,muscleUnit:'kg'})),
  ...['2026-12-16','2026-12-17','2026-12-18'].map(date=>({date,weight:81,fat:19,muscle:61,muscleUnit:'kg'})),
  {date:'2026-12-19',muscle:70,muscleUnit:'%'},{date:'2026-12-31',weight:99}];
 db.garmin={activities:[{id:'a',date:'2026-12-22'},{id:'a',date:'2026-12-22'},{id:'b',date:'2026-12-20'},{id:'c',date:'2026-12-31'}]};`);
 const out=a.value("nutritionTrend(db,'2026-12-28')");
 assert.deepEqual(out,{weight:1,fat:-1,muscle:1,activities:1,latestActivity:'2026-12-22',latestMeasure:'2026-12-19'});
 assert.equal(a.run('db.nutrition===undefined'),true);
 assert.equal(a.run('nutritionEnergy()'),null);
 a.run('db.body.entries=db.body.entries.slice(1)');
 assert.equal(a.run("nutritionTrend(db,'2026-12-28').weight"),null);
});

test('Studio • sept dates calendaires, doublons, unités et valeurs manquantes',()=>{
 const a=boot()
 a.run(`const input=[
 {date:'2026-12-21',weight:500,muscle:99},
 {date:'2026-12-22',weight:76,fat:18,muscle:79,muscleUnit:'%',regions:{armL:3},fatRegions:{armL:0.8}},
 {date:'2026-12-28',weight:80,muscle:61,muscleUnit:'kg',water:45,regions:{armL:4,armR:3.3}},
 {date:'2026-12-28',weight:84,muscle:63,muscleUnit:'kg',fat:16},
 {date:'2026-12-29',weight:400,fat:10,muscle:70}]
 const avg=bodyWeek(input,'2026-12-28')`)
 assert.deepEqual(a.value('[avg.weight,avg.fat,avg.muscle,avg.muscleUnit,avg.water,avg.bone]'),[79,17,62,'kg',45,null])
 assert.deepEqual(a.value('[avg.counts.weight,avg.counts.muscle,avg.regions.armL,avg.regions.armR,avg.fatRegions.armL,avg.fatRegions.torso]'),[2,1,3.5,3.3,.8,null])
 assert.equal(a.run("bodyWeek(input,'2027-01-08').weight"),null)
 assert.equal(a.run("bodyWeek([{date:'2026-12-31',fat:0}],'2027-01-01').fat"),0)
})
test('Studio • courbe 90 j stable, clic, sélection régionale et retour à la moyenne',()=>{
 const a=boot()
 a.run(`const d=i=>new Date((dayIndex(todayISO())-i)*86400000).toISOString().slice(0,10)
 db.body.heightCm=180
 db.body.entries=Array.from({length:105},(_,i)=>({date:d(104-i),weight:60+i/10,regions:{armL:2+i/100},fatRegions:{armL:1}}))
 go('corps')`)
 const screen=()=>a.element('v-corps').innerHTML
 assert.match(screen(),/Moyenne sur 7 jours/)
 assert.match(screen(),/70,1<em>kg/)
 assert.match(screen(),/value="90" selected/)
 assert.equal((screen().match(/data-measure=/g)||[]).length,90)
 assert.equal((screen().split('<details class="past"')[0].match(/class="editEntry"/g)||[]).length,7)
 assert.equal((screen().match(/class="editEntry"/g)||[]).length,105)
 assert.match(screen(),/Voir plus · 98/)
 a.run(`inspectBodyPoint({clientX:89},{getBoundingClientRect:()=>({left:11,width:640}),querySelectorAll:()=>[39,312].map((x,i)=>({getAttribute:()=>x,dataset:{measure:d(i?0:89)}}))})`)
 assert.equal(a.run('state.bodyDate===d(89)'),true)
 assert.match(screen(),/61,5<em>kg/)
 assert.match(screen(),/dot chosen/)
 assert.equal((screen().match(/data-measure=/g)||[]).length,90)
 a.run("selectBody('armL')")
 assert.match(screen(),/2,15<em>kg/)
 a.run("showBodyDate(null)")
 assert.match(screen(),/3,01<em>kg/)
 a.run("switchRegions(true)")
 assert.match(screen(),/1<em>kg/)
 a.run("state.bodyRange=0;showBodyDate(d(8));go('stats');go('corps')")
 assert.equal(a.run('state.bodyDate'),null)
 assert.equal(a.run('state.bodyRange'),90)
 assert.equal(a.run('db.body.entries.length'),105)
})
test('Studio • observateur limité même avec une ancienne version du résumé',()=>{
 const a=boot()
 a.run(`const sample={sessions:[1,6,5,4,3,7,2].map(n=>({name:'Jour '+n,date:'2026-11-0'+n,entries:[],note:'privé'})),body:{entries:[{date:todayISO(),weight:71,fat:17,muscle:54,muscleUnit:'kg',water:39,bone:2,regions:{armR:3}}]},garmin:{health:{battery:33}}}
 const projection=partnerSummary(sample)
 const legacy={...sample,measures:sample.body.entries,score:99,health:{day:todayISO(),battery:90}}`)
 assert.deepEqual(a.value('projection.sessions.map(s=>s.name)'),['Jour 7','Jour 6','Jour 5','Jour 4','Jour 3'])
 assert.doesNotMatch(a.run('JSON.stringify(projection)'),/armR|battery|privé|Jour 2|garmin|health|score/)
 for(const type of ['projection','legacy']){
  const view=a.run('peerView({details:'+type+'})')
  assert.match(view,/71 kg/);assert.match(view,/54 kg/);assert.match(view,/17 %/)
  assert.doesNotMatch(view,/39 kg|2 kg|90 <span>/);assert.match(view,/non partagés/)
  assert.doesNotMatch(view,/Jour 2|Modifier|Récupération|Historique/)
  assert.equal((view.match(/<details>/g)||[]).length,5)
 }
})
test('Studio • les tendances suivent Garmin même sans séance',()=>{
 const a=boot()
 a.run("go('nutrition');go('stats')")
 const s=a.element('v-stats').innerHTML
 assert.ok(s.includes('Mes tendances et mon activité'));assert.doesNotMatch(s,/class="gCard|card gCard|recCard|Body Battery/)
 assert.doesNotMatch(a.element('v-nutrition').innerHTML,/Mes tendances et mon activité/)
})
test('Studio • mode nuit local, propre au profil et hors journal',()=>{
 const a=boot(),before=a.stored()
 a.run('applyStudio(true);settings()')
 assert.match(a.element('sheet').innerHTML,/role="switch" checked/)
 assert.deepEqual(a.stored(),before)
 const b=boot(null,{saved:a.dump()})
 assert.equal(b.run('studioNight'),true)
 const c=boot(null,{saved:[...a.dump(),['statsstats.space.v1','recomp']]})
 assert.equal(c.run('studioNight'),false)
})
test('Studio • résumé partagé rafraîchi une seule fois après changement de jour',async()=>{
 const a=connected(historical)
 await a.run('syncCloud()')
 await a.run('shareCloud(true)')
 await a.run("localStorage.setItem(syncKey,JSON.stringify({...cloudBase(),studioTrendDay:'2020-01-01'}));syncCloud()")
 assert.equal(a.run('server.rev'),3)
 assert.equal(a.run('server.summary.week.asOf===todayISO()'),true)
 await a.run('syncCloud()')
 assert.equal(a.run('server.rev'),3)
 assert.deepEqual(a.value('server.summary.measures'),[])
})

test('Studio • tendances visibles sans dépliage et gestion du zéro',()=>{
 const a=boot()
 a.run("go('stats')")
 const s=a.element('v-stats').innerHTML
 const block=s.match(/<section class="card nutritionContext">[\s\S]*?<\/section>/)[0]
 assert.doesNotMatch(block,/<summary|<details|hidden|onclick/)
 assert.match(block,/trendCells/)
 assert.match(block,/3 jours/)
 assert.doesNotMatch(a.run("nutritionContext({weight:-0,fat:0,muscle:null,activities:0},true)"),/-0 kg|NaN|undefined/)
})

test('Studio • tendances du profil consulté, agrégées et jamais empruntées à l’observateur',()=>{
 const a=boot()
 a.run(`const day=n=>new Date((dayIndex(todayISO())-n)*86400000).toISOString().slice(0,10)
 const partner={sessions:[],body:{entries:[1,2,3,15,16,17].map(n=>({date:day(n),weight:n<14?60:62,fat:n<14?23:24,muscle:n<14?44:43,muscleUnit:'kg'}))},
 garmin:{activities:[1,1,6,7].map(n=>({date:day(n),id:'perso'+n,points:[[15,88]]}))}}
 db.garmin={activities:[{date:day(1),id:'local'}]}
 const shared=partnerSummary(partner)
 const view=peerView({details:shared})`)
 assert.deepEqual(a.value('shared.trends'),{weight:-2,fat:-1,muscle:1,activities:2})
 assert.doesNotMatch(a.run('JSON.stringify(shared)'),/perso|points|latest|garmin|local/)
 const view=a.run('view')
 assert.ok(view.indexOf('Moyennes sur 7 jours')<view.indexOf('Mes tendances et mon activité')&&view.indexOf('Mes tendances et mon activité')<view.indexOf('Dernières séances'))
 assert.match(view,/-2 kg/);assert.match(view,/2 activités importées/)
 const old=a.run("peerView({details:{sessions:[],measures:[]}})")
 assert.match(old,/En attente du prochain bilan/)
 assert.doesNotMatch(old,/activité importée|2 activités/)
})

test('Studio • courbes cubiques bornées et points sélectionnables',()=>{
 const a=boot()
 const p=[[0,10],[3,80],[4,80],[60,5],[64,6],[89,10]]
 const path=a.run('smoothPath('+JSON.stringify(p)+')')
 const parts=path.split(' C')
 assert.equal(parts.length,p.length)
 for(let i=1;i<parts.length;i++){
  const [x0,y0]=p[i-1],[x1,y1]=p[i]
  const coords=parts[i].split(' ').map(v=>v.split(',').map(Number))
  assert.deepEqual(coords.at(-1),p[i])
  for(const [x,y] of coords)assert.ok(x>=x0&&x<=x1&&y>=Math.min(y0,y1)&&y<=Math.max(y0,y1))
 }
 assert.doesNotMatch(a.run("smoothPath([[0,1],[0,2],[3,3]])"),/NaN|Infinity/)
 for(const tab of ['corps','stats']){
  const svg=a.run("state.tab='"+tab+"';chartSVG([{date:'2026-09-10',v:61},{date:'2026-09-11',v:63},{date:'2026-09-15',v:60}])")
  assert.match(svg,/class="line" d="M[^"]+ C/)
  assert.equal((svg.match(/data-measure/g)||[]).length,tab==='corps'?3:0)
 }
})

test('Studio • les dessins distinguent côtés, séances et six groupes visibles de face',()=>{
 const a=boot()
 const figures=a.run('recFigures({pec:{score:90},quad:{score:31}})')
 assert.match(figures,/data-view="front"/)
 assert.match(figures,/data-muscle="pec"[^>]+var\(--good\)/)
 assert.match(figures,/data-muscle="quad"[^>]+var\(--low\)/)
 assert.deepEqual([...new Set([...figures.matchAll(/data-muscle="(\w+)"/g)].map(m=>m[1]))].sort(),['bi','core','front','pec','quad','side'])
 assert.notEqual(a.run("studioFigure('armR')"),a.run("studioFigure('armL')"))
 assert.notEqual(a.run("artwork({id:'mass-1'})"),a.run("artwork({id:'mass-2'})"))
})

test('Studio • la courbe cardiaque laisse les interruptions visibles',()=>{
 const a=boot()
 const graph=a.run("gPlot({entries:[]},{points:[[0,100],[10,122],[20,110],[280,120],[289,115]],elapsed:300})")
 const path=graph.match(/stroke-linecap="round" d="([^"]+)"/)[1]
 assert.equal((path.match(/M/g)||[]).length,2)
 assert.equal((path.match(/C/g)||[]).length,3)
})

test('Studio • toucher la courbe ramène la vraie mesure dans le tableau',()=>{
 const a=boot()
 a.run(`const day=n=>new Date((dayIndex(todayISO())-n)*86400000).toISOString().slice(0,10)
 db.body.entries=[{date:day(4),weight:60},{date:day(3),weight:66},{date:day(0),weight:63}]
 go('corps')`)
 const screen=()=>a.element('v-corps').innerHTML
 const dots=[...screen().matchAll(/data-measure="([0-9-]+)" cx="([.0-9]+)"/g)].map(([,measure,x])=>({measure,x}))
 assert.equal(dots.length,3)
 a.run(`const dots=${JSON.stringify(dots)}
 inspectBodyPoint({clientX:5+Number(dots[1].x)*2},{getBoundingClientRect:()=>({left:5,width:640}),querySelectorAll:()=>dots.map(d=>({dataset:d,getAttribute:()=>d.x}))})`)
 assert.equal(a.run('state.bodyDate'),dots[1].measure)
 assert.match(screen(),/66<em>kg/)
 a.run("showBodyDate(null)")
 assert.match(screen(),/63<em>kg/)
})

test('Studio • silhouettes liées au profil actif dans Corps, Séance et Forme, indépendamment du prénom',()=>{
 for(const [id,kind] of [['mass','masculine'],['recomp','feminine']]){
  const a=boot(null,{saved:[['statsstats.space.v1',id]]})
  a.run("names[activeSpace]='Test'")
  const before=a.run("studioFigure()")
  a.run("names[activeSpace]='Autre prénom';applyStudio(true)")
  assert.equal(a.run("studioFigure()").replace(/studio-sketch-\d+/g,"mask"),before.replace(/studio-sketch-\d+/g,"mask"))
  assert.ok(before.includes('data-silhouette="'+kind+'"'))
  for(const tab of ['corps','seance','forme']){
   a.run("go('"+tab+"')")
   const body=a.element('v-'+tab).innerHTML
   const figures=[...body.matchAll(/data-silhouette="([^"]+)"/g)].map(m=>m[1])
   assert.deepEqual(figures,[kind])
  }
 }
})
test('Studio • zones et couleurs de récupération pour les deux silhouettes',()=>{
 for(const id of ['mass','recomp']){
  const a=boot(null,{saved:[['statsstats.space.v1',id]]})
  const drawings=a.value("['',...regionKeys,'upper','lower','all'].map(z=>studioFigure(z))")
  assert.equal(new Set(drawings).size,9)
  const figures=a.run('recFigures({pec:{score:82},quad:{score:55}})')
  assert.match(figures,/data-muscle="pec"[^>]+var\(--good\)/)
  assert.match(figures,/data-muscle="quad"[^>]+var\(--low\)/)
  assert.equal(new Set([...figures.matchAll(/data-muscle="(\w+)"/g)].map(m=>m[1])).size,6)
  assert.doesNotMatch(figures,/undefined|NaN/)
 }
})

test('2.3 • périodes de programme, changement d’année et semaine partielle',()=>{
 const a=boot()
 a.run("db.start='2026-12-30'")
 assert.equal(a.run("weekReport('2026-12-29')"),null)
 assert.equal(a.run("weekReport('2026-12-30').closed"),false)
 assert.equal(a.run("weekReport('2027-01-05').closed"),false)
 a.run("const w=weekReport('2027-01-06')")
 assert.equal(a.run("weekISO(w.start)"),'2026-12-30')
 assert.equal(a.run("weekISO(w.end)"),'2027-01-05')
 assert.equal(a.run("w.closed"),true)
 assert.equal(a.run("weekReport('2027-01-06',-55).index"),0)
 assert.equal(a.run("weekReport('2027-01-06',55).index"),1)
 assert.match(a.run("weeklyHTML(w)"),/Aucune séance enregistrée/)
 assert.doesNotMatch(a.run("weeklyHTML(w)"),/NaN|undefined|Infinity|−100|Stable/)
})
test('2.3 • une seule validation par modèle, même avec séance libre, doublon, gainage, séance future',()=>{
 const a=boot()
 a.run(`db.start=weekISO(dayIndex(todayISO())-3)
 db.sessions=['mass-1','mass-1',null,'mass-2','mass-3','mass-4'].map((templateId,i)=>({
  id:''+i,templateId,date:i===5?weekISO(dayIndex(todayISO())+1):todayISO(),name:'Test',
  entries:[{name:'Test',unit:i===3?'seconds':'reps',sets:[{weight:50,reps:i===4?null:10}]}]}))
 renderSeance();const w=weekReport()`)
 assert.equal(a.run("w.done"),1)
 assert.equal(a.run("w.goal"),4)
 assert.equal(a.run("w.cur.volume"),1500)
 a.run('go("stats")');
 assert.match(a.element('v-stats').innerHTML,/1 \/ 4/)
 assert.match(a.run("weeklyHTML(w)"),/3 séances supplémentaires/)
})
test('2.3 • cardio facultatif, recomposition et Body Battery sur le deuxième profil',()=>{
 const a=boot(null,{hash:'#recomposition'})
 a.run(`db.start=todayISO()
 db.sessions=db.templates.filter(onPlan).map(t=>({name:t.name,date:todayISO(),templateId:t.id,entries:[
 {name:'Test',unit:t.optional?'minutes':'reps',sets:[{reps:t.optional?35:10,weight:t.optional?0:20}]}]}))
 const g={mode:activeSpace,binding:'b',health:{day:todayISO(),battery:72,sleep:24000},activities:[]}
 applyGarmin(g);applyGarmin({...g,health:{day:todayISO(),sleep:23000}})
 const w=weekReport()`)
 assert.equal(a.run('w.done'),3)
 assert.equal(a.run('w.goal'),3)
 assert.equal(a.run('w.cur.cardio'),35)
 assert.equal(a.run('w.cur.nights'),1)
 assert.match(a.run("gCard()"),/Body Battery[\s\S]*72 <span>/)
 assert.match(a.run('weeklyHTML(w)'),/Musculation[\s\S]*35 min/)
 assert.doesNotMatch(a.run('weeklyHTML(w)'),/Prise de masse|perdre du poids/)
})
test('2.3 • moyenne journalière identique pour les tendances et la semaine malgré les doublons',()=>{
 const a=boot()
 a.run(`db.start='2026-12-01'
 db.body.entries=[1,2,3,16,17,18,18].map((n,i)=>({date:'2026-12-'+String(n).padStart(2,'0'),weight:i<5?80:i===5?78:88}))
 const t=nutritionTrend(db,'2026-12-28')`)
 assert.equal(a.run('t.weight'),1)
 assert.equal(a.run("bodyWeek(db.body.entries,'2026-12-20').weight"),81)
 a.run('db.body.entries.reverse()')
 assert.equal(a.run("nutritionTrend(db,'2026-12-28').weight"),1)
})
test('2.3 • écarts poids et sommeil, même fraction de semaine, minimum trois dates distinctes',()=>{
 const a=boot()
 a.run(`db.start='2026-12-01'
 const dates=[1,2,3,4,8,9,10,11].map(n=>'2026-12-'+String(n).padStart(2,'0'))
 db.body.entries=dates.map((date,i)=>({date,weight:i%4===3?110:i<4?80:80.25}))
 db.garmin={nights:dates.map((day,i)=>({day,sleep:i%4===3?34000:i<4?25800:23520})),health:{day:dates[6],sleep:23520}}
 const w=weekReport('2026-12-10',0),short=weekReport('2026-12-09',0)`)
 assert.equal(a.run('w.weight'),.25)
 assert.equal(a.run('w.sleep'),-38)
 assert.equal(a.run('w.cur.nights'),3)
 assert.match(a.run('weeklyHTML(w)'),/\+250 g/)
 assert.match(a.run('weeklyHTML(w)'),/−38 min/)
 assert.equal(a.run('short.weight'),null)
 assert.equal(a.run('short.sleep'),null)
})
test('2.3 • records historiques uniques, évolution du volume et exclusion des dates futures',()=>{
 const a=boot()
 a.run(`db.start='2026-12-01'
 db.sessions=[1,8,9,15].map((day,i)=>({date:weekISO(dayIndex(db.start)+day-1),entries:[
 {name:'Test',sets:[{weight:[40,45,50,100][i],reps:10}]},
 {name:'Gainage',unit:'seconds',sets:[{weight:30,reps:15}]},
 {name:'Tractions',bodyweight:true,sets:[{weight:0,reps:5+i}]}]}))
 const w=weekReport('2026-12-15')`)
 assert.equal(a.run('w.records.size'),1)
 assert.equal(a.run('w.records.get("Test").weight'),50)
 assert.equal(a.run('w.volume'),137.5)
 assert.equal(a.run("weekReport('2026-12-15',-2).records.size"),0)
 assert.equal(a.run("weekReport('2026-12-15',-2).volume"),null)
})
test('2.3 • quatre séances comparables, progression, plateau, baisse répétée et absence de signal ambigu',()=>{
 const a=boot()
 a.run(`db.start='2026-11-01'
 const sample=(reps,weights=[50,50,50,50])=>{db.sessions=reps.map((r,i)=>({date:weekISO(dayIndex(db.start)+7*i),
 name:'<Test>',entries:[{name:'<Test>',sets:[{weight:weights[i],reps:r}]}]}))}
 const read=()=>weekReport('2026-11-29').moves[0]?.status`)
 for(const [reps,status] of [[[10,10,10,10],'stable'],[[10,11,9,8],'down'],[[10,10,11,12],'up'],[[10,10,10,9],undefined],[[10,11,9,10],undefined]]){
  assert.equal(a.run('sample('+JSON.stringify(reps)+');read()'),status)
 }
 assert.equal(a.run('sample([10,10,10,10],[40,42,45,50]);read()'),'up')
 assert.equal(a.run('sample([10,10,10,9],[40,42,45,50]);read()'),undefined)
 for(const edit of ['db.sessions.shift()','db.sessions[1].entries[0].hold=true','db.sessions[2].entries[0].sets.push({weight:40,reps:8})','db.sessions[1].entries[0].unit="minutes"','db.sessions[0].date="2026-09-10"','db.sessions[2].entries[0].target={sets:2,reps:"8–10"}']){
  assert.equal(a.run('sample([10,10,10,10]);'+edit+';read()'),undefined)
 }
 a.run('sample([10,10,10,10])')
 assert.doesNotMatch(a.run("weeklyHTML(weekReport('2026-11-29'))"),/<Test>/)
})
test('2.3 • bilan privé, sans écriture ni modification de la forme ou des partages',()=>{
 const a=boot()
 a.run("db.start=weekISO(dayIndex(todayISO())-8);go('stats')")
 const stored=a.dump(),data=a.value('db'),projection=a.value('partnerSummary(db)')
 assert.match(a.element('v-stats').innerHTML,/Bilan hebdomadaire/)
 a.run("weeklyOpen();weeklyOpen(0);closeSheet()")
 assert.deepEqual(a.value('db'),data)
 assert.deepEqual(a.dump(),stored)
 assert.deepEqual(a.value('partnerSummary(db)'),projection)
 assert.doesNotMatch(a.run('peerView({details:partnerSummary(db)})'),/weeklyOpen|weekMoves|Bilan hebdomadaire/)
 assert.equal((a.element('tabs').innerHTML.match(/<button/g)||[]).length,5)
})
test('2.3 • manifeste Android, icônes Studio, fichiers disponibles hors ligne',()=>{
 const root=path.join(__dirname,'..')
 const manifest=JSON.parse(fs.readFileSync(path.join(root,'manifest.webmanifest'),'utf8'))
 const worker=fs.readFileSync(path.join(root,'sw.js'),'utf8')
 for(const icon of manifest.icons){
  const image=fs.readFileSync(path.join(root,icon.src))
  assert.ok(icon.src.startsWith('studio-')&&worker.includes('./'+icon.src))
  assert.equal(image.readUInt32BE(0),0x89504e47)
  assert.equal(icon.sizes,image.readUInt32BE(16)+'x'+image.readUInt32BE(20))
 }
 assert.ok(manifest.icons.some(i=>i.purpose==='maskable'&&i.sizes==='512x512'))
})
test('2.3 • même exercice deux fois le premier jour et modèle archivé',()=>{
 const a=boot()
 a.run(`db.start=todayISO()
 db.templates[1].archived=true
 db.sessions=[50,60].map(weight=>({date:todayISO(),templateId:'mass-1',entries:[{name:'Test',sets:[{weight,reps:8}]}]}))
 const w=weekReport()`)
 assert.equal(a.run('w.goal'),3)
 assert.equal(a.run('w.done'),1)
 assert.equal(a.run('w.records.size'),0)
})

function readyBench(){
 const a=boot()
 train(a,1,0,Array(3).fill([77.5,8]));a.run('saveSession()');recover(a)
 return a
}
test('2.4 • les seuils de forme et du muscle concerné freinent la hausse sans se cumuler',()=>{
 const a=readyBench()
 a.run(`const bench=db.templates.find(t=>t.id==='mass-1'),advice=(score,pec)=>proposal(bench.exercises[0],bench,{form:{score},rows:{pec:{score:pec},quad:{score:5}}})`)
 for(const [score,pec,w,n] of [[82,82,80,6],[81,94,77.5,8],[60,90,77.5,8],[59,95,77.5,6],[90,81,77.5,8],[90,59,77.5,6],[null,95,77.5,8],[90,undefined,80,6]]){
  const p=a.value(`advice(${score},${pec})`)
  assert.equal(p.weight,w)
  assert.deepEqual(p.reps,[n,n,n])
 }
 a.run('db.sessions[0].date=recDay(Date.now()-22*24*recHour)')
 assert.equal(a.run('advice(96,96).weight'),77.5)
 a.run('db.sessions[0].date=recDay(Date.now()+24*recHour)')
 assert.equal(a.run('advice(96,96).weight'),77.5)
})
test('2.4 • reprise immédiate, force locale insuffisante malgré la forme générale',()=>{
 const a=boot()
 train(a,1,0,Array(3).fill([77.5,8]));a.run('saveSession();db.recQuestions=false;startSession("mass-1")')
 assert.ok(a.run('state.session.form.score>=82'))
 assert.deepEqual(a.value('state.input'),{weight:77.5,reps:8})
 assert.match(a.element('v-seance').innerHTML,/Pectoraux 70\/100/)
 assert.equal(a.run('doneCount(state.session)'),0)
})
test('2.4 • ressenti facultatif, saisie personnelle, brouillon et séries validées',()=>{
 const a=readyBench()
 a.run('startSession("mass-1")')
 assert.equal(a.run('state.input.weight'),80)
 assert.equal((a.element('v-seance').innerHTML.match(/class="suggested"/g)||[]).length,2)
 assert.doesNotMatch(a.element('v-seance').innerHTML,/Charge de départ/)
 a.run('recAnswer("pec",2)')
 assert.deepEqual(a.value('state.input'),{weight:77.5,reps:6})
 a.run('recFresh()')
 assert.equal(a.run('state.input.weight'),80)
 a.run('formAnswer(1)')
 assert.equal(a.run('state.input.weight'),77.5)
 a.run('formAnswer(4);changeAmount("weight",75);changeAmount("reps",7);formAnswer(0)')
 assert.deepEqual(a.value('state.input'),{weight:75,reps:7})
 assert.equal(a.element('pick-weight').className,'')
 const b=boot(null,{saved:a.dump()})
 assert.deepEqual(b.value('state.input'),{weight:75,reps:7})
 b.run('validateSet();formAnswer(3);switchMove(0,0)')
 assert.equal(b.run('isSuggested("weight")'),false)
 b.run('saveSession()')
 assert.equal(b.stored().sessions.at(-1).entries.length,1)
 assert.equal(b.stored().sessions.at(-1).entries[0].sets.length,1)
 assert.equal(b.stored().sessions.at(-1).entries[0].sets[0].weight,75)
 assert.equal(b.stored().sessions.at(-1).entries[0].auto,undefined)
})
test('2.4 • la modification du palier respecte le ressenti et une série ajoutée reste libre',()=>{
 const a=readyBench()
 a.run('startSession("mass-1");formAnswer(1);stepSheet()')
 a.element('loadStep').value='5';a.run('saveStep()')
 assert.equal(a.run('state.input.weight'),77.5)
 a.run('formAnswer(4)')
 assert.equal(a.run('state.input.weight'),82.5)
 a.run('extraSet()')
 assert.equal(a.run('isSuggested("weight")||isSuggested("reps")'),false)
})
test('2.4 • charge inconnue du second profil, cardio et séance libre',()=>{
 const a=boot(null,{hash:'#recomposition'})
 a.run('startSession("rc-upper")')
 assert.equal(a.run('state.input.weight'),null)
 assert.equal(a.run('isSuggested("weight")'),false)
 assert.equal(a.run('isSuggested("reps")'),true)
 a.run('closeSessionView();startSession("rc-full");switchMove(5)')
 assert.doesNotMatch(a.element('v-seance').innerHTML,/class="suggested"|class="dailyPick"/)
 a.run('closeSessionView();startSession(null);addExerciseToSession("Presse à cuisses")')
 assert.doesNotMatch(a.element('v-seance').innerHTML,/class="suggested"|class="dailyPick"/)
})
test('2.4 • les chiffres saisis restent disponibles après un détour par une autre machine',()=>{
 const a=readyBench()
 a.run('startSession("mass-1");recAnswer("pec",1)')
 assert.deepEqual(a.value('state.input'),{weight:77.5,reps:8})
 a.run('recFresh();changeAmount("weight",75);changeAmount("reps",7);switchMove(1);switchMove(0)')
 assert.deepEqual(a.value('state.input'),{weight:75,reps:7})
 assert.equal(a.run('doneCount(state.session)'),0)
 a.run('validateSet();saveSession()')
 assert.equal(a.run('db.sessions.at(-1).entries[0].auto'),undefined)
 assert.equal(a.run('db.sessions.at(-1).entries[0].sets[0].reps'),7)
})

test('2.5.1 • quatre cartes, trois séances musculaires et cardio seul',()=>{
 const a=boot(null,{hash:'#recomposition'})
 a.run('db.manualWeek=5')
 const expected=[
 ['rc-upper',[3,3,3,2,3,2,2,2]],
 ['rc-lower',[3,3,3,4,3,2,2]],
 ['rc-full',[3,3,4,4,3,1]],
 ['rc-cardio',[1,1,1]]
 ]
 assert.deepEqual(a.value('db.templates.filter(onPlan).map(t=>[t.id,stage(t).exercises.map(x=>x.targetSets)])'),expected)
 assert.deepEqual(a.value('db.templates.filter(t=>onPlan(t)&&!t.optional).map(t=>t.id)'),['rc-upper','rc-lower','rc-full'])
 assert.equal(a.run('db.templates.find(t=>t.id==="rc-cardio").optional'),true)
 assert.deepEqual(a.value('db.templates.slice(0,3).map(t=>t.exercises.at(-1).targetReps)'),['12–15','10–20','20–25'])
 assert.doesNotMatch(a.element('v-seance').innerHTML,/Full body léger/)
 a.run('go("prog")');
 const names=['Haut du corps','Bas du corps','Full body / cardio','Cardio uniquement'];
 assert.deepEqual(a.value('db.templates.filter(t=>!t.archived).map(t=>t.name)'),names)
 for(const name of names)assert.ok(a.element('v-prog').innerHTML.includes(name))
 a.run('go("seance")');
 for(const name of names)assert.ok(a.element('v-seance').innerHTML.includes(name))
 assert.equal((a.element('v-seance').innerHTML.match(/state.pick='rc-/g)||[]).length,4)
 a.run('state.pick="rc-cardio";renderSeance()');assert.match(a.element('v-seance').innerHTML,/<h1>Cardio uniquement<\/h1>/)

})
test('2.5 • migration non destructive, idempotente et propre au profil de recomposition',()=>{
 const a=boot(null,{hash:'#recomposition'})
 a.run(`db.templates=recompProgramV1();db.programVersions=['recomp-11-v1'];db.templates[0].exercises[0].targetSets=5;
 db.templates.push({id:'personnel',name:'Séance personnelle',exercises:[{name:'Curl haltères',targetSets:4}]});
 db.profile={name:'Profil test',aim:'Progresser en force et en endurance'};
 db.sessions=[{id:'ancien',date:todayISO(),templateId:'rc-upper',name:'Haut',entries:[{name:'Développé assis machine',sets:[{weight:25,reps:9}]}]}];
 db.body.entries=[{date:todayISO(),weight:60}];db.exerciseLib=['Mouvement personnel'];db.manualWeek=7;save()`)
 const old=a.value('db')
 const b=boot(null,{saved:a.dump()})
 assert.equal(b.run('db.programVersions.includes("recomp-11-v5")'),true)
 assert.deepEqual(b.value('db.sessions'),old.sessions)
 assert.deepEqual(b.value('db.body'),old.body)
 assert.deepEqual(b.value('db.templates.find(t=>t.id==="personnel")'),old.templates.at(-1))
 assert.equal(b.run('db.templates.find(t=>t.id==="rc-upper-ancien").exercises[0].targetSets'),5)
 assert.equal(b.run('db.templates.find(t=>t.id==="rc-upper-ancien").archived'),true)
 assert.equal(b.run('db.manualWeek'),7)
 assert.equal(b.run('db.profile.aim'),'Perte de gras et gain musculaire')
 assert.equal(b.run('db.exerciseLib.includes("Mouvement personnel")'),true)
 assert.equal(b.run('validBackup(db)'),true)
 const c=boot(null,{saved:b.dump()})
 assert.deepEqual(c.value('db'),b.value('db'))
 const mass=boot()
 assert.equal(mass.run('db.programVersions.includes("recomp-11-v5")'),false)
 assert.deepEqual(mass.value('db.templates.map(t=>t.id)'),['mass-1','mass-2','mass-3','mass-4'])
})
test('2.5 • choisir le cardio, mémoriser le vrai sport, sans créer de fausse charge',()=>{
 const a=boot(null,{hash:'#recomposition'})
 a.run('startSession("rc-full");closeSheet();switchMove(5);chooseRecompMove()')
 for(const name of ['Marche inclinée','Escalier','Course sur tapis','Vélo','HIIT','Body Combat'])assert.ok(a.element('sheet').innerHTML.includes(name))
 a.run('applyRecompMove(3)')
 assert.equal(a.run('state.session.entries[5].name'),'Vélo')
 assert.equal(a.run('state.input.reps'),20)
 assert.equal(a.run('state.input.weight'),null)
 a.run('changeAmount("reps",22);validateSet();switchMove(5);applyRecompMove(1);saveSession()')
 assert.equal(a.run('db.sessions[0].entries[0].name'),'Vélo')
 assert.equal(a.run('db.sessions[0].entries[0].sets[0].reps'),22)
 assert.equal(a.run('db.sessions[0].entries[0].sets[0].weight'),null)
 assert.equal(a.run('weekReport().done'),0)
 assert.equal(a.run('weekReport().cur.cardio'),22)
 assert.equal(a.run('validBackup(db)'),true)
})
test('2.5 • assistance : pas de hausse automatique, de tonnage ni de faux record',()=>{
 const a=boot(null,{hash:'#recomposition'})
 a.run('startSession("rc-upper");closeSheet();switchMove(1);chooseRecompMove();applyRecompMove(1)')
 assert.equal(a.run('state.session.entries[1].name'),'Tractions assistées')
 assert.equal(a.run('state.session.entries[1].auto'),null)
 assert.match(a.element('v-seance').innerHTML,/Assistance en kg/)
 a.run('changeAmount("weight",25);changeAmount("reps",10);validateSet();saveSession()')
 assert.equal(a.run('weekReport().cur.volume'),0)
 assert.equal(a.run('prBefore("Tractions assistées","2099-01-01")'),0)
 assert.equal(a.run('formPerformance(db.sessions[0].entries[0],db.sessions[0].entries[0].sets)'),null)
 a.run('go("stats");state.statsEx="Tractions assistées";renderStats()')
 assert.match(a.element('v-stats').innerHTML,/Assistance min/)
 assert.doesNotMatch(a.element('v-stats').innerHTML,/1RM estimé/)
 assert.equal(a.run('validBackup(db)'),true)
})
test('2.5 • variante non assistée récupère uniquement son historique et reprend le brouillon',()=>{
 const a=boot(null,{hash:'#recomposition'})
 a.run('startSession("rc-upper");closeSheet();chooseRecompMove();applyRecompMove(1)')
 assert.equal(a.run('state.session.entries[0].name'),'Développé assis machine')
 a.run('changeAmount("weight",17);changeAmount("reps",10);validateSet()')
 const b=boot(null,{saved:a.dump()})
 assert.equal(b.run('state.session.entries[0].name'),'Développé assis machine')
 assert.equal(b.run('state.session.entries[0].sets[0].weight'),17)
 b.run('saveSession();startSession("rc-upper");closeSheet();applyRecompMove(1)')
 assert.equal(b.run('state.input.weight'),17)
})
test('2.5 • rappel facultatif : charge à ajuster manuellement, sans perturber la proposition principale',()=>{
 const a=boot(null,{hash:'#recomposition'})
 a.run('db.templates.push({...recompProgramV2().find(t=>t.id==="rc-bonus"),archived:true});db.manualWeek=5;startSession("rc-full");closeSheet();changeAmount("weight",40);changeAmount("reps",10);validateSet();saveSession();startSession("rc-bonus");closeSheet()')
 assert.equal(a.run('state.input.weight'),null)
 assert.equal(a.run('state.session.entries[0].auto'),null)
 a.run('changeAmount("weight",25);changeAmount("reps",10);validateSet();saveSession();startSession("rc-full");closeSheet()')
 assert.equal(a.run('state.input.weight'),40)
 assert.equal(a.run('weekReport().done'),1)
})


test('2.5.1 • migration de la version 2.5 : archive le bonus, préserve les exercices et l’historique',()=>{
 const a=boot(null,{hash:'#recomposition'});
 a.run(`db.templates=recompProgramV2();db.programVersions=['recomp-11-v2'];
 db.templates.find(t=>t.id==='rc-upper').exercises[0].targetSets=5;
 db.sessions=[{id:'bonus-ancien',date:todayISO(),templateId:'rc-bonus',name:'Full body léger',entries:[{name:'Presse à cuisses',sets:[{weight:25,reps:9}]}]}];
 db.manualWeek=7;gUpdate({enabled:true,binding:'guest-test'});save()`);
 const original=a.value('db'),b=boot(null,{saved:a.dump()});
 assert.deepEqual(b.value('db.templates.filter(t=>!t.archived).map(t=>t.id)'),['rc-upper','rc-lower','rc-full','rc-cardio']);
 assert.equal(b.run('db.templates.find(t=>t.id==="rc-bonus").archived'),true);
 assert.equal(b.run('db.templates.find(t=>t.id==="rc-upper").exercises[0].targetSets'),5);
 assert.deepEqual(b.value('db.sessions'),original.sessions);
 assert.equal(b.run('gPrefs().binding'),'guest-test');assert.equal(b.run('db.manualWeek'),7);
 assert.equal(b.run('validBackup(db)'),true);
 assert.deepEqual(boot(null,{saved:b.dump()}).value('db'),b.value('db'));
});
test('2.5.1 • Garmin : clé publique de secours, données privées hors requête et retour interrompu sans désactivation',async()=>{
 const a=boot(null,{saved:[['statsstats.space.v1','recomp']]});
 a.run('window.location.replace=url=>window.hit=url;gUpdate({enabled:true,binding:"guest"});go("prog")');
 await a.run('pullGarmin(true)');
 const u=new URL(a.run('window.hit'));
 assert.equal(u.searchParams.get('profil'),'recomp');assert.equal(u.searchParams.get('sync'),'1');
 assert.equal(u.searchParams.get('pub'),u.hash.slice(6).split(',')[0]);
 assert.notEqual(u.searchParams.get('pub'),a.run('JSON.parse(localStorage.getItem(G_PENDING)).key'));
 const b=boot(null,{saved:a.dump()});
 b.run('window.location.replace=u=>window.hit=u;window.location.hash="#garmin-interrupted-recomp"');await b.run('initScale()');
 assert.equal(b.run('JSON.parse(localStorage.getItem(G_PENDING)).retry'),1);
 assert.equal(new URL(b.run('window.hit')).pathname,'/garmin/sync');
 b.run('window.location.hash="#garmin-interrupted-recomp"');await b.run('initScale()');
 assert.equal(b.run('gPrefs().enabled'),true);assert.equal(b.run('gPrefs().binding'),'guest');
 assert.equal(b.run('gPrefs().error'),'unavailable');assert.equal(b.run('localStorage.getItem(G_PENDING)'),null);
 assert.equal(b.run('state.tab'),'prog');assert.equal(b.run('gDue(gPrefs(),Date.now())'),false);
 b.run('localStorage.setItem(G_PENDING,"{}")');b.run('window.location.hash="#garmin-interrupted"');await b.run('initScale()');
 assert.equal(b.run('localStorage.getItem(G_PENDING)'),"{}");
});

test('2.6 • navigation, détail Forme, aucune carte de récupération en Séance et retour de modification',()=>{
 for(const slot of ['mass','recomp']){
  const a=boot(null,{saved:[['statsstats.space.v1',slot]]});
  assert.deepEqual([...a.element('tabs').innerHTML.matchAll(/<span>([^<>]+)<\/span>/g)].map(m=>m[1]),['Séance','Corps','Stats','Nutrition','Forme']);
  assert.doesNotMatch(a.element('v-seance').innerHTML,/recOpen|recCard|go\('forme'\)|Forme générale/);
  a.run('go("prog")');assert.match(a.element('v-prog').innerHTML,/Retour à Séance/);
  a.run('go("forme")');assert.match(a.element('v-forme').innerHTML,/Forme générale[\s\S]*Récupération musculaire[\s\S]*Body Battery/);
  a.run('go("stats")');assert.doesNotMatch(a.element('v-stats').innerHTML,/Body Battery|recCard|Forme générale/);
 }
});
test('2.6 • volume et unités dès le départ, y compris au lancement',()=>{
 const a=boot(null,{hash:'#recomposition'});
 for(const w of [1,2,3,4,5,11]){
  a.run('db.manualWeek='+w);
  assert.deepEqual(a.value('db.templates.map(t=>stage(t).exercises.filter(e=>entryUnit(e)!=="minutes").reduce((n,e)=>n+e.targetSets,0))'),[20,20,17,0]);
  assert.deepEqual(a.value('db.templates.map(t=>stage(t).exercises.filter(e=>entryUnit(e)==="minutes").length)'),[0,0,1,3]);
 }
 for(const id of ['rc-upper','rc-lower']){
  a.run('startSession("'+id+'")');assert.equal(a.run('state.session.entries.some(e=>entryUnit(e)==="minutes")'),false);
  a.run('closeSheet();closeSessionView()');
 }
});
test('2.6 • migration depuis 2.5.1, sauvegarde intacte, cycle et surcharge personnalisée conservés',()=>{
 const a=boot(null,{hash:'#recomposition'});
 a.run('db.templates=recompProgramV3();db.programVersions=["recomp-11-v3"];db.manualWeek=3;db.templates[0].exercises[0].targetSets=4;db.templates[0].exercises[0].targetReps="6–9";db.templates[0].exercises[0].rest="4 min";db.loadSteps={"Curl haltères":0.5};save()');
 const original=a.value('db'),b=boot(null,{saved:a.dump()});
 assert.equal(b.run('db.templates[0].exercises.length'),6);
 assert.deepEqual(b.value('db.templates[0].exercises[0]'),original.templates[0].exercises[0]);
 assert.equal(b.run('db.templates[1].exercises.length'),7);
 assert.deepEqual(b.value('db.loadSteps'),original.loadSteps);
 assert.equal(b.run('db.manualWeek'),3);
 assert.deepEqual(b.value('db.sessions'),original.sessions);
 assert.equal(b.run('validBackup(db)'),true);
 assert.deepEqual(boot(null,{saved:b.dump()}).value('db'),b.value('db'));
});
test('2.6 • hausse excessive retenue, petit palier autorisé, charge inconnue vierge',()=>{
 const a=boot(null,{hash:'#recomposition'});
 a.run('const x=db.templates[0].exercises.find(e=>e.name==="Curl haltères"),prev={target:{sets:2,reps:"10–15"},sets:Array.from({length:2},()=>({weight:6,reps:15}))}');
 assert.equal(a.run('recommend(x,prev).weight'),6);
 a.run('db.loadSteps={[x.name]:.5}');assert.equal(a.run('recommend(x,prev).weight'),6.5);
 assert.equal(a.run('recommend(x,null).weight'),null);
});
test('2.6 • forme sur 7 jours sans interpoler ni mélanger les profils',()=>{
 const a=boot();
 a.run('const days=formDays({sessions:[{date:"2026-01-03",startedAt:1,form:{score:78}},{date:"2026-01-03",startedAt:2,form:{score:64}},{date:"2026-01-09",form:{score:99}}]},81,"2026-01-07")');
 assert.deepEqual(a.value('days.map(d=>d.score)'),[null,null,64,null,null,null,81]);
 assert.equal(a.run('formHistory(null)'),'');
});
test('2.6 • un modèle synchronisé aux clés réordonnées reste reconnu',()=>{
 const a=boot(null,{hash:'#recomposition'});
 a.run('const t=recompProgramV3()[1];t.exercises=t.exercises.map(x=>Object.fromEntries(Object.entries(x).reverse()))');
 assert.deepEqual(a.value('migrateRecomp26(t).exercises'),a.value('recompProgram()[1].exercises'))
});
test('2.6 • bilan visible dans Stats, navigation dans la carte et aucun renvoi Nutrition en Séance',()=>{
 for(const slot of ['mass','recomp']){
  const a=boot(null,{saved:[['statsstats.space.v1',slot]]});
  a.run('db.start=weekISO(dayIndex(todayISO())-9);renderSeance();go("stats")')
  assert.doesNotMatch(a.element('v-seance').innerHTML,/class="fuel"|go\('nutrition'\)|class="bars"|Voir mes mesures|class="weekly"/)
  assert.match(a.element('tabs').innerHTML,/Nutrition/)
  const stats=a.element('v-stats').innerHTML
  assert.match(stats,/Moyennes sur 7 jours[\s\S]*Semaine en cours[\s\S]*Mes tendances et mon activité/)
  assert.match(stats,new RegExp('Musculation · 0 / '+(slot==='mass'?4:3)))
  assert.doesNotMatch(a.run('weeklyPanel()'),/<details|<summary|weeklyLink|openSheet/)
  const initial=a.element('sheet').innerHTML
  a.run('weeklyOpen(-1)')
  assert.match(a.element('weeklyPanel').innerHTML,/Bilan de la semaine/)
  a.run('weeklyOpen(0)')
  assert.match(a.element('weeklyPanel').innerHTML,/Semaine en cours/)
  assert.equal(a.element('sheet').innerHTML,initial)
  a.run('weeklyOpen(-1);go("seance");go("stats")')
  assert.match(a.element('v-stats').innerHTML,/Semaine en cours/)
 }
});
test('2.6.1 • Stats conserve la progression et laisse l’historique dans Séance pour les deux profils',()=>{
 for(const slot of ['mass','recomp']){
  const a=boot(null,{saved:[['statsstats.space.v1',slot]]});
  const removed=/Dernières séances|recentStats|Volume total|Séries totales/;
  a.run('go("stats")');
  assert.doesNotMatch(a.element('v-stats').innerHTML,removed);
  a.run('db.sessions='+JSON.stringify(historical.sessions)+';db.sessions.push({...db.sessions[0],id:"second",date:"2026-05-12"})');
  const before=a.value('db.sessions');
  a.run('state.statsEx="Développé couché barre";state.statsMetric="volume";renderStats()');
  const stats=a.element('v-stats').innerHTML;
  assert.doesNotMatch(stats,removed);
  assert.match(stats,/Mes tendances et mon activité[\s\S]*>Exercice<[\s\S]*>Volume<[\s\S]*>480<span[^>]*> kg<\/span>[\s\S]*chart-stats/);
  a.run('go("seance")');
  assert.match(a.element('v-seance').innerHTML,/Historique[\s\S]*openSession\('second'\)[\s\S]*openSession\('history'\)/);
  assert.deepEqual(a.value('db.sessions'),before);
 }
});

test('2.6 • temps de repos réels et nouvelles séries',()=>{
 const a=boot(null,{hash:'#recomposition'})
 a.run('db.autoRest=true;startSession("rc-upper");closeSheet()')
 assert.deepEqual(a.value('state.session.entries.map(restSeconds)'),[150,120,120,90,90,90,90,60])
 assert.deepEqual(a.value('state.session.entries.filter((e,i)=>i===3||i===7).map(e=>[e.name,e.target.sets,e.target.reps,e.sets[0].weight])'),[['Pec Fly',2,'10–15',null],['Crunch lesté machine',2,'12–15',null]])
 a.run('changeAmount("weight",10);changeAmount("reps",9);validateSet()')
 assert.equal(a.run('Math.round((endTime-Date.now())/1000)'),150)
 a.run('closeSessionView();startSession("rc-lower");closeSheet()')
 assert.deepEqual(a.value('state.session.entries.map(restSeconds)'),[180,150,150,90,90,90,90])
 assert.equal(a.run('restSeconds({target:{rest:"2–3 min"}})'),180)
});

test('2.6.1 • un point ouvre les cinq dernières séances du seul exercice choisi',()=>{
 const a=boot(historical);
 a.run(`
   const chartButton=document.getElementById('v-stats').querySelector('.sessionChart');
   const recentPanel=document.getElementById('exerciseRecent');
   recentPanel.dataset={};
   const dots=Array.from({length:7},(_,i)=>({getAttribute:()=>39+i*45.5,classList:{toggle(){}}}));
   const svg={getBoundingClientRect:()=>({left:10,width:640}),contains:()=>true,querySelectorAll:()=>dots};
   chartButton.querySelector=q=>q==='svg'?svg:{};
   chartButton.setAttribute=(k,v)=>chartButton[k]=v;
   const tap=i=>chartButton.onclick({detail:1,clientX:10+2*(39+i*45.5)});
   go("stats");
   state.statsEx="Gainage planche";renderStats()
 `);
 assert.doesNotMatch(a.element('v-stats').innerHTML,/NaN|Infinity/);
 a.run('chartButton.onclick({detail:0})');
 assert.match(a.element('exerciseRecent').innerHTML,/45 s/);
 a.run(`
   db.sessions=Array.from({length:7},(_,i)=>({...db.sessions[0],id:'s'+i,date:'2026-05-1'+i}));
   state.statsEx="Développé couché barre";renderStats();
   recentPanel.hidden=true;tap(4)
 `);
 const list=a.element('exerciseRecent');
 assert.equal(list.hidden,false);
 assert.equal(a.run("chartButton['aria-expanded']"),'true');
 assert.deepEqual(list.innerHTML.match(/\d+\/05\/2026/g),[16,15,14,13,12].map(d=>d+'/05/2026'));
 assert.match(list.innerHTML,/aria-current="true".*80 kg × 6[\s\S]*?14\/05\/2026/);
 assert.doesNotMatch(list.innerHTML,/45 s/);
 a.run('tap(0)');
 assert.doesNotMatch(list.innerHTML,/aria-current|10\/05\/2026/);
 assert.equal((list.innerHTML.match(/class="litem"/g)||[]).length,5);
 a.run('tap(0)');
 assert.equal(list.hidden,true);
 assert.equal(list.innerHTML,'');
});

test('2.6.2 • migration du premier profil : volume stable, historique et réglages intacts',()=>{
 const fresh=boot(),old=fresh.stored();
 old.programVersions=['masse-11-v1'];
 old.templates=old.templates.map(t=>({...t,exercises:t.exercises.map(e=>{
  const change=fresh.value('MASS_VOLUME_262').find(([id,name])=>id===t.id&&name===e.name);
  return change?{...e,targetSets:change[2]}:e;
 })}));
 old.sessions=historical.sessions;old.body=historical.body;old.manualWeek=2;
 old.templates[1].exercises.find(e=>e.name==='Mollets debout').rest='120 s';
 old.templates.push(historical.templates[1]);
 const upgraded=boot(old),d=upgraded.stored();
 assert.deepEqual(upgraded.value('db.templates.filter(onPlan).map(stageCount)'),[20,20,20,20]);
 assert.deepEqual(d.sessions,old.sessions);assert.deepEqual(d.body,old.body);
 assert.equal(d.manualWeek,2);assert.equal(d.start,old.start);
 assert.deepEqual(d.templates.find(t=>t.id==='custom'),historical.templates[1]);
 assert.equal(d.templates[1].exercises.find(e=>e.name==='Mollets debout').rest,'120 s');
 assert.equal(d.programVersions.includes('masse-11-v2'),true);
 assert.deepEqual(boot(d).stored(),d);
 old.templates[1].exercises.find(e=>e.name==='Presse à cuisses').targetSets=5;
 old.templates[3].archived=true;
 const custom=boot(old).stored();
 assert.equal(custom.templates[1].exercises.find(e=>e.name==='Presse à cuisses').targetSets,5);
 assert.deepEqual(custom.templates[3],old.templates[3]);
});
test('2.6.2 • les séries affichées sont les séries proposées dans les quatre nouvelles séances',()=>{
 const app=boot();
 app.run('db.manualWeek=1');
 for(const id of ['mass-1','mass-2','mass-3','mass-4']){
  app.run('startSession('+JSON.stringify(id)+')');
  assert.equal(app.value('state.session.entries.reduce((n,e)=>n+e.sets.length,0)'),20);
  app.run('state.session=null;db.draft=null;save()');
 }
});

test('2.6.2 • deuxième profil : migration ciblée sans modifier le cardio ni les historiques',()=>{
 const a=boot(null,{hash:'#recomposition'});
 a.run('db.templates=recompProgramV4();db.programVersions=["recomp-11-v4"];db.manualWeek=3;db.templates[1].exercises[0].rest="4 min";save()');
 const old=a.value('db'),b=boot(null,{saved:a.dump()});
 assert.deepEqual(b.value('db.templates.map(t=>t.exercises.filter(x=>entryUnit(x)!=="minutes").reduce((n,x)=>n+x.targetSets,0))'),[20,20,17,0]);
 assert.deepEqual(b.value('db.templates[0]'),old.templates[0]);
 assert.deepEqual(b.value('db.templates[3]'),old.templates[3]);
 assert.equal(b.value('db.templates[1].exercises[0].rest'),'4 min');
 assert.deepEqual(b.value('db.templates[2].exercises.at(-1)'),old.templates[2].exercises.at(-1));
 assert.equal(b.run('db.manualWeek'),3);
 assert.deepEqual(b.value('db.sessions'),old.sessions);
 assert.deepEqual(boot(null,{saved:b.dump()}).value('db'),b.value('db'));
 a.run('db.templates[1].exercises.find(e=>e.name==="Leg curl assis").targetSets=5;save()');
 const custom=boot(null,{saved:a.dump()});
 assert.equal(custom.run('db.templates[1].exercises.find(e=>e.name==="Leg curl assis").targetSets'),5);
});

test('2.6.3 · fin de repos : écran GO trois secondes, vibration unique, annulation silencieuse',()=>{
 const pulses=[],timeouts=new Map();let seq=0;
 const a=boot(undefined,{navigator:{vibrate:p=>pulses.push([...p])},setTimeout:(fn,ms)=>{timeouts.set(++seq,{fn,ms});return seq},clearTimeout:id=>timeouts.delete(id)});
 const go=a.element('restGo');
 assert.equal(go.hidden,true);
 a.run('startTimer(60);endTime=Date.now()-1;tick();tick()');
 assert.equal(go.hidden,false);
 assert.equal(a.run('endTime'),0);
 assert.deepEqual(pulses,[[190,90,190]]);
 const autoHide=timeouts.get(a.run('restGoTimeout'));
 assert.equal(autoHide.ms,3000);autoHide.fn();assert.equal(go.hidden,true);
 a.run('startTimer(60);startTimer(0);tick()');
 assert.equal(go.hidden,true);assert.equal(pulses.length,1);
 a.run('startTimer(60);endTime=Date.now()-1;tick();hideRestGo()');
 assert.equal(go.hidden,true);assert.equal(pulses.length,2);
});
test('2.6.3 · aucun signal en sautant ou prolongeant le repos, API vibration facultative',()=>{
 const a=boot();
 a.run('startTimer(60);extendRest()');
 assert.ok(a.run('endTime-Date.now()>74000'));
 a.run('startTimer(0);tick()');assert.equal(a.element('restGo').hidden,true);
 a.run('startTimer(1);endTime=Date.now()-1;tick()');assert.equal(a.element('restGo').hidden,false);
 a.run('startTimer(60)');assert.equal(a.element('restGo').hidden,true);
});
test('2.6.3 · notification système autorisée et uniquement en arrière-plan',async()=>{
 const a=boot();
 a.run('window.Notification={permission:"granted"};document.hidden=true;navigator.serviceWorker={ready:Promise.resolve({showNotification:(title,opts)=>{window.notice={title,opts}}})}');
 a.run('startTimer(60);endTime=Date.now()-1;tick()');
 await new Promise(resolve=>setImmediate(resolve));
 assert.equal(a.element('restGo').hidden,true);
 assert.equal(a.run('window.notice.title'),'GO · Repos terminé');
 assert.deepEqual(a.value('window.notice.opts.vibrate'),[190,90,190]);
 a.run('document.hidden=false;restOnReturn()');assert.equal(a.element('restGo').hidden,false);
 a.run('startTimer(0);window.Notification.permission="denied";document.hidden=true;window.notice=null;startTimer(60);endTime=Date.now()-1;tick()');
 await new Promise(resolve=>setImmediate(resolve));assert.equal(a.run('window.notice'),null);
});
test('2.6.3 · thème du relais transmis pour les deux profils et services',()=>{
 for(const profile of ['mass','recomp']){
  const a=boot(null,{saved:[['statsstats.space.v1',profile]]});
  for(const [night,theme] of [[false,'day'],[true,'night']]){
   a.run('applyStudio('+night+')');
   for(const path of ['/','/garmin']){
    assert.equal(a.run('relayURL('+JSON.stringify(path)+',true)'), 'https://stats-stats-withings.quickbull65.chatgpt.site'+path+'?profil='+profile+'&theme='+theme+'&sync=1');
   }
  }
 }
});

test('2.6.4 · accès direct selon le motif, sans supprimer les réglages ni rediriger en séance',()=>{
 for(const slot of ['mass','recomp']){
  const a=boot(null,{saved:[['statsstats.space.v1',slot]]});
  a.run('window.location.assign=u=>window.hit=u');
  for(const [name,fn,path,prefs] of [['Withings','manageScale','/','scaleUpdate'],['Garmin','manageGarmin','/garmin','gUpdate']]){
   a.run('settings()');
   const action=a.element('sheet').innerHTML.match(new RegExp('onclick="([^"]+)" aria-label="Connecter '+name+'"'))[1];
   assert.equal(action,fn+'(true)');
   a.run(action);
   assert.equal(new URL(a.run('window.hit')).pathname,path==='/'?'/resume':'/garmin/resume');
   assert.equal(new URL(a.run('window.hit')).searchParams.get('profil'),slot);
   a.run(fn+'()');assert.equal(new URL(a.run('window.hit')).pathname,path);
   a.run(prefs+'({enabled:true,error:"auth"})');a.run(fn+'(true)');
   assert.equal(new URL(a.run('window.hit')).pathname,path);
   assert.equal(new URL(a.run('window.hit')).searchParams.get('reauth'),'1');
   a.run(prefs+'({enabled:false,error:null})');
  }
  a.run('state.session={};window.hit=null;manageScale(true);manageGarmin(true)');
  assert.equal(a.run('window.hit'),null);
 }
});
test('2.6.4 · Withings : clé publique de secours, route dédiée, retour interrompu sans désactivation',async()=>{
 for(const slot of ['mass','recomp']){
  const a=boot(null,{saved:[['statsstats.space.v1',slot]]});
  a.run('window.location.replace=u=>window.hit=u;scaleUpdate({enabled:true,binding:"wa"});go("prog")');
  await a.run('pullScale(true)');
  const u=new URL(a.run('window.hit'));assert.equal(u.pathname,'/sync');
  assert.equal(u.searchParams.get('profil'),slot);assert.equal(u.searchParams.get('sync'),'1');
  assert.equal(u.searchParams.get('pub'),u.hash.slice(6));assert.notEqual(u.searchParams.get('pub'),a.run('JSON.parse(localStorage.getItem(SCALE_PENDING)).key'));
  const b=boot(null,{saved:a.dump()});
  b.run('window.location.replace=u=>window.hit=u;window.location.hash="#withings-interrupted'+(slot==='recomp'?'-recomp':'')+'"');await b.run('initScale()');
  assert.equal(b.run('JSON.parse(localStorage.getItem(SCALE_PENDING)).retry'),1);assert.equal(new URL(b.run('window.hit')).pathname,'/sync');
  b.run('window.location.hash="#withings-interrupted'+(slot==='recomp'?'-recomp':'')+'"');await b.run('initScale()');
  assert.equal(b.run('scalePrefs().enabled'),true);assert.equal(b.run('scalePrefs().binding'),'wa');
  assert.equal(b.run('scalePrefs().error'),'unavailable');assert.equal(b.run('localStorage.getItem(SCALE_PENDING)'),null);assert.equal(b.run('state.tab'),'prog');
  assert.equal(b.run('scaleAllowed(scalePrefs(),Date.now())'),false);
 }
});
test('2.6.4 · la première activation demande toujours une confirmation, pas les suivantes',async()=>{
 let asks=0;
 const a=boot(null,{saved:[['statsstats.space.v1','mass']],confirm:()=>{asks++;return false}});
 for(const kind of ['withings','garmin']){
  a.run('window.location.hash="#'+kind+'-enable"');
  await a.run('initScale()');
 }
 assert.equal(asks,2);assert.equal(a.run('scalePrefs().enabled'),undefined);assert.equal(a.run('gPrefs().enabled'),undefined);
 a.run('scaleUpdate({enabled:true});gUpdate({enabled:true});window.location.replace=u=>window.hit=u;window.location.hash="#withings-enable";initScale()');
 await new Promise(resolve=>setImmediate(resolve));
 assert.equal(asks,2);
});

