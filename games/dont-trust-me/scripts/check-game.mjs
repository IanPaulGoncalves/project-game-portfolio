import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import ts from 'typescript';
const source=readFileSync(new URL('../src/engine.ts',import.meta.url),'utf8');
const compile=text=>ts.transpileModule(text,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText;
const mapsUrl='data:text/javascript;base64,'+Buffer.from(compile(readFileSync(new URL('../src/maps.ts',import.meta.url),'utf8'))).toString('base64');
const compiled=compile(source).replace("from './maps'",'from '+JSON.stringify(mapsUrl));
const {Game,stages}=await import('data:text/javascript;base64,'+Buffer.from(compiled).toString('base64'));
const idle={left:false,right:false,jump:false,interact:false};
const tick=(game,seconds,input={})=>{for(let t=0;t<seconds;t+=1/120)game.step(1/120,{...idle,...input});};
const until=(game,predicate,input,limit=1400)=>{for(let n=0;n<limit&&!predicate();n++)game.step(1/120,{...idle,...input});assert.ok(predicate(),'objetivo alcançado dentro do limite');};
for(let level=0;level<7;level++) {
  const game=new Game();game.reset(level);
  const move=level===5?{left:true}:{right:true};
  if(game.gap){
    until(game,()=>game.x>=390,move);
    until(game,()=>game.x>=635,{...move,jump:true});
    tick(game,.4,move);
  }
  if(level===3){
    until(game,()=>game.x>=455,move);
    until(game,()=>game.x>=600,{...move,jump:true});
    tick(game,.35,move);assert.equal(game.triggered,false,'pulo evita a placa de pressão');
  }
  if(level===4){
    tick(game,6);assert.equal(game.energy,0,'esperar não energiza a porta');
    until(game,()=>game.x>1080,move);
    tick(game,.5,{left:true});
    assert.equal(game.open,true,'passos alimentam a porta');
  }
  if(level===2){until(game,()=>game.x>1030,move);tick(game,.1,{interact:true});}
  else until(game,()=>game.won,move);
  assert.equal(game.won,true,`sala ${level+1} tem solução`);
  assert.equal(game.deaths,0,`sala ${level+1} pode ser concluída sem morrer`);
  console.log(`Sala ${level+1}: solução física validada`);
}
const fall=new Game();fall.reset(1);until(fall,()=>fall.dead>0,{right:true});assert.equal(fall.deaths,1);tick(fall,.6);assert.equal(fall.x,105);assert.equal(fall.deaths,1,'reinício preserva erros');
const button=new Game();button.reset(3);until(button,()=>button.dead>0,{right:true});assert.ok(button.triggered,'botão ativa a armadilha');
const red=new Game();red.reset(2);red.x=806;tick(red,.01,{interact:true});assert.equal(red.redChoices,1);assert.equal(red.deaths,1);assert.equal(red.won,false);
const reversed=new Game();reversed.reset(5);tick(reversed,.1,{right:true});assert.ok(reversed.x<105,'controles invertidos');
const jumping=new Game();tick(jumping,.1,{jump:true});assert.ok(jumping.y<446);const vy=jumping.vy;tick(jumping,.01,{jump:true});assert.ok(jumping.vy>vy,'segurar não causa saltos infinitos');
const dtGames=[60,120,144].map(fps=>{const g=new Game();for(let n=0;n<fps;n++)g.step(1/fps,{...idle,right:true});return g;});
assert.ok(Math.max(...dtGames.map(g=>g.x))-Math.min(...dtGames.map(g=>g.x))<.01,'deslocamento independente da taxa de quadros');
console.log('Quedas, botão, porta falsa, memória, reinício, controles invertidos e taxas de quadros — OK');
const movement=(g,x)=>g.reversed?(g.x<x?{left:true}:{right:true}):(g.x<x?{right:true}:{left:true});
const moveTo=(g,x,extra={})=>until(g,()=>Math.abs(g.x-x)<3||g.won,{...movement(g,x),...extra});
const press=(g)=>{tick(g,.025,{interact:true});tick(g,.025);};
function jumpTo(g,x,extra={},double=false){
  for(let n=0;n<600;n++) {
    const t=n/120,jumping=!double||t<.60||t>.635;
    const direction=Math.abs(g.x-x)<2?{}:movement(g,x);
    g.step(1/120,{...idle,...extra,...direction,jump:g.type==='swap'?false:jumping,interact:g.type==='swap'?jumping:!!extra.interact});
    assert.equal(g.deaths,0,`${g.type}: salto até ${x}, x=${g.x.toFixed(1)}, y=${g.y.toFixed(1)}`);
    if(g.won||(t>.25&&g.grounded&&Math.abs(g.x-x)<4)){tick(g,.025,extra);return;}
  }
  assert.fail(`${g.type}: salto não terminou em ${x}; x=${g.x}, y=${g.y}, suporte=${g.support}`);
}
function ride(g,id,extra={},auto=false) {
  moveTo(g,auto?360:280,extra);
  until(g,()=>g.movingPlatforms.some(p=>p.id===id&&p.x<(auto?450:380)),extra);
  for(let i=0;i<1000&&g.support!==id;i++) {
    const p=g.movingPlatforms.find(p=>p.id===id);
    const target=p.x+p.w/2-14;
    g.step(1/120,{...idle,...extra,...movement(g,target),jump:!auto});
    assert.equal(g.deaths,0,`${g.type}: embarque na balsa`);
  }
  assert.equal(g.support,id,'jogador embarca na plataforma móvel');
  const carriedFrom=g.x;tick(g,.25,extra);assert.ok(Math.abs(g.x-carriedFrom)>1,'plataforma transporta o jogador sem teclas de direção');
  until(g,()=>g.movingPlatforms.find(p=>p.id===id).x>(auto?740:590),extra,2200);
  jumpTo(g,auto?970:865,extra);
}
for(let level=7;level<stages.length;level++) {
  const g=new Game();g.reset(level);
  const right={right:true};
  if(g.type==='nojump'){moveTo(g,266);press(g);assert.ok(g.bridge);}
  if(g.type==='spring')ride(g,'ferry',{},true);
  if(g.type==='hold')ride(g,'contact',{interact:true});
  if(g.type==='stillness'){moveTo(g,875);tick(g,3.1);assert.ok(g.open);}
  if(g.type==='flee'){
    moveTo(g,360);jumpTo(g,470);jumpTo(g,735);jumpTo(g,865);
    jumpTo(g,735);jumpTo(g,470);jumpTo(g,300);until(g,()=>g.won,{left:true});
  }
  if(g.type==='moon'){moveTo(g,320);jumpTo(g,600);jumpTo(g,1000);}
  if(g.type==='double'){moveTo(g,325);jumpTo(g,650,{},true);jumpTo(g,1030,{},true);}
  if(['swap','fakefloor'].includes(g.type)){
    moveTo(g,392);jumpTo(g,650);
  }
  if(g.type==='traffic') {
    for(let i=0;i<3000&&!g.won;i++)g.step(1/120,{...idle,right:(g.elapsed+1/120)%5<2.79});
  }
  if(g.type==='sequence'){
    moveTo(g,345);jumpTo(g,450);jumpTo(g,570);press(g);
    jumpTo(g,450);jumpTo(g,286);press(g);
    jumpTo(g,450);jumpTo(g,585);jumpTo(g,720);jumpTo(g,832);press(g);jumpTo(g,1030);
  }
  if(g.type==='key'){
    moveTo(g,290);jumpTo(g,420);jumpTo(g,610);if(!g.key)jumpTo(g,610);
    assert.ok(g.key);jumpTo(g,785);jumpTo(g,1030);
  }
  if(g.type==='finale'){
    moveTo(g,480);until(g,()=>g.x>650,{right:true,jump:true});tick(g,.3,right);assert.ok(g.key);
    moveTo(g,836);press(g);assert.ok(g.reversed&&g.jumpDisabled);
    moveTo(g,286);press(g);assert.ok(g.open);until(g,()=>g.won,{right:true});
  }
  if(g.type==='backtrack'){moveTo(g,860);moveTo(g,405);assert.ok(g.open);}
  if(g.type==='timer'){
    moveTo(g,266);press(g);moveTo(g,370);jumpTo(g,480);moveTo(g,515);jumpTo(g,785);jumpTo(g,1030);
  }
  if(!g.won)until(g,()=>g.won,{right:true,interact:g.type==='hold'});
  assert.equal(g.deaths,0,`sala ${level+1} (${g.type}) tem solução sem mortes`);
  console.log(`Sala ${level+1}: ${g.type} — solução completa sem mortes`);
}
const nojump=new Game();nojump.reset(7);tick(nojump,.2,{jump:true});assert.equal(nojump.y,446);assert.ok(nojump.events.includes('blocked'));
const ceiling=new Game();ceiling.reset(9);ceiling.x=500;tick(ceiling,.3,{jump:true});assert.ok(ceiling.deaths>0,'teto pune saltos');
const hold=new Game();hold.reset(20);hold.bridge=true;const raft=hold.movingPlatforms[0];hold.x=raft.x+20;hold.y=raft.y-44;hold.support=raft.id;tick(hold,.2,{interact:true});assert.equal(hold.deaths,0);hold.x=600;tick(hold,.8);assert.equal(hold.deaths,1,'ponte some ao soltar E');
const fake=new Game();fake.reset(21);until(fake,()=>fake.dead>0,{right:true});assert.equal(fake.deaths,1,'piso desenhado não é sólido');
const traffic=new Game();traffic.reset(15);traffic.x=500;traffic.elapsed=3;tick(traffic,.01,{right:true});assert.equal(traffic.deaths,1);
const sequence=new Game();sequence.reset(16);sequence.x=286;press(sequence);assert.equal(sequence.switches.length,0);assert.ok(!sequence.open,'ordem incorreta não abre');
const timer=new Game();timer.reset(22);timer.x=266;press(timer);assert.ok(timer.open);tick(timer,5.9);assert.ok(!timer.open);press(timer);assert.ok(timer.open,'temporizador permite nova tentativa');
console.log('24 salas, pulo desativado, teto, pontes, sinais, sequência e temporizador — OK');
for(const fullSequence of [false,true]) {
  const g=new Game();g.reset(23);moveTo(g,836);press(g);
  if(fullSequence){moveTo(g,286);press(g);}
  assert.ok(g.jumpDisabled&&!g.key,'reproduz bloqueio anterior sem coletar a chave');
  press(g);assert.equal(g.jumpDisabled,false);assert.equal(g.reversed,false);assert.equal(g.switches.length,0);
  moveTo(g,480);until(g,()=>g.x>650,{right:true,jump:true});tick(g,.3,{right:true});assert.ok(g.key);
  moveTo(g,836);press(g);moveTo(g,286);press(g);until(g,()=>g.won,{right:true});
  assert.equal(g.deaths,0,'última sala se recupera sem reinício e sem mortes');
}
const moving=new Game();moving.reset(18);const beforeHazard=moving.hazards[0].y;tick(moving,.5);assert.notEqual(moving.hazards[0].y,beforeHazard);
moving.x=moving.hazards[0].x-14;moving.y=moving.hazards[0].y-22;moving.grounded=false;tick(moving,.01);assert.equal(moving.deaths,1,'serras móveis têm colisão real');
const flowSource=compile(readFileSync(new URL('../src/flow.ts',import.meta.url),'utf8'));
const {RoomTransition}=await import('data:text/javascript;base64,'+Buffer.from(flowSource).toString('base64'));
const flow=new RoomTransition();flow.begin(0,23);assert.equal(flow.tick(.5,false),null);assert.equal(flow.tick(9,true),null);assert.equal(flow.tick(.7,false),1);assert.equal(flow.tick(2,false),null);
flow.begin(2,23);flow.cancel();assert.equal(flow.tick(2,false),null,'reinício cancela a passagem pendente');flow.begin(23,23);assert.equal(flow.tick(2,false),null,'final não tenta abrir uma sala inexistente');
console.log('Recuperação do final nas duas ordens, transporte de plataformas, serras e transição automática pausável — OK');
const progressSource=ts.transpileModule(readFileSync(new URL('../src/progress.ts',import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText;
const {restoreSave}=await import('data:text/javascript;base64,'+Buffer.from(progressSource).toString('base64'));
const migrated=restoreSave(JSON.stringify({completed:true,current:6,unlocked:6,deaths:17,redChoices:2,sound:false,best:4}),24);
assert.equal(migrated.current,7);assert.equal(migrated.unlocked,7);assert.equal(migrated.deaths,17);assert.equal(migrated.redChoices,2);assert.equal(migrated.sound,false);assert.equal(migrated.completed,false);assert.equal(migrated.best,null);
const continuing=restoreSave(JSON.stringify({current:4,unlocked:5,deaths:8}),24);assert.equal(continuing.current,4);assert.equal(continuing.unlocked,5);
assert.equal(restoreSave('{',24).current,0);assert.equal(restoreSave(JSON.stringify({volume:99,current:999,unlocked:999}),24).volume,1);
const finished=restoreSave(JSON.stringify({campaignVersion:2,current:23,unlocked:23,completed:true,best:2}),24);assert.ok(finished.completed);assert.equal(finished.current,23);
console.log('Migração da campanha original, progresso parcial, preferências e armazenamento inválido — OK');


