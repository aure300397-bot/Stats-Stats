const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');

const html = fs.readFileSync(path.join(__dirname, '../index.html'), 'utf8');
const source = html.match(/<script>([\s\S]*?)<\/script>/)[1];
const key = 'statsstats.db.v1';

function boot(initial, options={}) {
  const storage = new Map(initial ? [[key, JSON.stringify(initial)]] : []);
  const elements = new Map();
  const element = id => {
    if (!elements.has(id)) {
      const classes=new Set();
      elements.set(id, {
        innerHTML: '', textContent: '', className: '', value: '', hidden:true,
        classList: {add: x=>classes.add(x),remove: x=>classes.delete(x),contains: x=>classes.has(x)},
      });
    }
    return elements.get(id);
  };
  const context = vm.createContext({
    structuredClone,
    localStorage: {getItem: k => storage.get(k) || null, setItem: (k, v) => storage.set(k, v)},
    document: {getElementById: element, querySelectorAll: () => [],addEventListener() {}},
    window: {scrollTo() {},addEventListener() {},location:{reload:options.reload||(()=>{})}},
    navigator: options.navigator||{},
    setInterval: () => 1, clearInterval() {}, setTimeout: () => 1, clearTimeout() {}, requestAnimationFrame: f => f(),
    confirm: () => true, console,
  });
  vm.runInContext(source, context);
  return {
    run: code => vm.runInContext(code, context),
    value: code => JSON.parse(vm.runInContext(`JSON.stringify(${code})`, context)),
    stored: () => JSON.parse(storage.get(key)), element,
  };
}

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
  body: {heightCm: 185, entries: [{date: '2026-07-15', weight: 80.3, fat: 14.5, muscle: 65.2, muscleUnit: 'kg'}]},
  exerciseLib: ['Développé couché barre', 'Mon exercice'],
};

test('nouvelle installation : quatre séances avec les volumes convenus', () => {
  const app = boot();
  assert.deepEqual(app.value('db.templates.map(t=>t.name)'),['Haut A','Bas A','Haut B','Bas B']);
  for(const [w,counts] of [[1,[17,13,17,15]],[2,[17,13,17,15]],[3,[18,14,18,16]],[4,[18,14,18,16]],[5,[20,17,20,18]],[11,[20,17,20,18]]]){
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

test('nutrition : les cinq journées et les portions sont cohérentes',()=>{
  for(let i=0;i<5;i++){
    const app=boot();
    app.run('go("nutrition");addDay('+i+')');
    const [k,p,g,l]=app.value('nutTotals(todayISO())');
    assert.ok(k>2970&&k<3030&&p>=155&&p<=165&&l<90&&g>380);
    assert.equal(boot(app.stored()).value('journal().length'),6);
    app.run('removeFood(0)');
    assert.equal(app.value('journal().length'),5);
  }
  const app=boot();
  app.run('go("nutrition");portionSheet(0)');
  app.element('food0').value='120';app.element('food1').value='100';
  app.run('saveFood()');
  assert.equal(app.value('nutTotals(todayISO())[0]'),162);
  app.run('editFood(0)');
  app.element('food1').value='0';app.run('saveFood()');
  assert.equal(app.value('journal().length'),1);
  assert.equal(app.value('nutTotals(todayISO())[0]'),108);
  app.run('state.lean=true;renderNutrition()');
  assert.ok(!app.element('v-nutrition').innerHTML.includes('Skyr et chocolat noir'));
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
  assert.ok(app.element('v-stats').innerHTML.includes('45 s'));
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
  a.run('saveSession();go("prog")');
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
  a.run('saveSession();startSession("mass-1")');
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
    a.run('saveSession();startSession("mass-2")');
    assert.equal(a.value('state.input.weight'),70);
  }
});

test('progression : ne pas ajouter du poids en même temps qu’une troisième série',()=>{
  const a=boot();
  a.run('db.manualWeek=2');
  train(a,1,1,[[50,12],[50,12]]);
  a.run('saveSession();db.manualWeek=3;startSession("mass-1");switchMove(1)');
  assert.equal(a.value('state.input.weight'),50);
  assert.equal(a.value('state.session.entries[1].sets.length'),3);
});

test('progression : le bilan permet de refuser une hausse même après une réouverture',()=>{
  const a=boot();
  train(a,1,0,Array(3).fill([77.5,8]));
  a.run('toggleHold(0,{setAttribute(){}});saveSession()');
  const b=boot(a.stored());
  b.run('startSession("mass-1")');
  assert.deepEqual(b.value('state.input'),{weight:77.5,reps:8});
});

test('progression : paliers individuels, réglage avant et après validation, sauvegarde',()=>{
  const a=boot();
  train(a,1,0,Array(3).fill([77.5,8]));
  a.run('saveSession();startSession("mass-1");stepSheet()');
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
    [3,0,3,10,0,3,0,2.5],[2,5,2,15,0,4,6,0],[1,4,2,18,10,3,4,11],[2,2,2,15,108,2,2,110.5]
  ]){
    const a=boot();
    a.run('db.manualWeek=1');
    train(a,id,index,Array(count).fill([weight,reps]));
    a.run(`saveSession();startSession("mass-${nextId}");switchMove(${nextIndex})`);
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
 a.run('go("corps");openBodyEntry("2026-07-15")');
 a.element('bDate').value='2026-07-15';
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
 a.run('db.body.entries.push({date:"2026-07-18",muscle:81,muscleUnit:"%"},{date:"2026-07-21",muscle:65.7,muscleUnit:"kg"})');
 assert.deepEqual(a.value('bodyData(db.body.entries,"muscle").series.map(x=>x.v)'),[65.2,65.7]);
 a.run('state.bodyRange=7');
 assert.equal(a.value('bodyData(db.body.entries,"muscle").series.length'),2);
 a.run('db.body.entries.push({date:"2026-07-22",weight:81})');
 assert.equal(a.value('bodyData(db.body.entries,"muscle").series.length'),1);
 a.run('state.bodyDate="2026-07-18";go("corps");selectBody("muscle")');
 assert.match(a.element('v-corps').innerHTML,/81 % le 18/);
 assert.doesNotMatch(a.element('v-corps').innerHTML,/NaN/);
});
test('corps : enregistrer, corriger et supprimer une mesure',()=>{
 const a=boot(historical);
 a.run('go("corps")');
 for(const [id,value] of Object.entries({bDate:"2026-07-16",bW:"81.25",bM:"66",bMU:"kg",bF:"14.1",torso:"32"}))a.element(id).value=value;
 a.run('saveBody()');
 assert.equal(a.value('bodyValue(db.body.entries[1],"imc")'),23.7);
 a.element('bW').value="81.5";
 a.run('saveBody()');
 assert.equal(a.stored().body.entries.length,2);
 assert.equal(a.stored().body.entries[1].weight,81.5);
 assert.equal(a.value('validBackup(db)'),true);
 a.run('deleteBody("2026-07-16")');
 assert.deepEqual(a.stored().body,historical.body);
});
