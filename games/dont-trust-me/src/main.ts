import './style.css';
import { Game, stages, SAVE_KEY, type Input } from './engine';
import { Renderer } from './render';
import { Sound } from './audio';
import { deathLine, idleLine } from './dialogue';
import { restoreSave } from './progress';
import { riddles } from './riddles';
import { RoomTransition } from './flow';

const LAST=stages.length-1, TOTAL=stages.length;
function readSave() {
  try{return restoreSave(localStorage.getItem(SAVE_KEY),TOTAL);}catch{return restoreSave(null,TOTAL);}
}
const previewRoom=import.meta.env.DEV?Number(new URLSearchParams(location.search).get('room')):0;
const previewMode=Number.isInteger(previewRoom)&&previewRoom>=1&&previewRoom<=TOTAL;
const save=readSave(), game=new Game(), sound=new Sound();
game.deaths=save.deaths;game.redChoices=save.redChoices;game.reset(save.current);sound.enabled=save.sound;sound.musicEnabled=save.music;sound.volume=save.volume;
let started=false, paused=true, overlay: 'intro'|'pause'|'levels'|'finish'|null='intro';
let hint=false, lineUntil=0, time=0, sessionTime=0, fakeClicks=0;
let actPage=Math.floor(game.level/8),lastMotion=0,idleCount=0;
let hintLevel=0;
const transition=new RoomTransition();
const input: Input={left:false,right:false,jump:false,interact:false};
let queuedJump=false,queuedInteract=false;
const app=document.querySelector<HTMLDivElement>('#app')!;
app.innerHTML=`
<main class="shell">
  <header class="topbar">
    <a class="brand" href="#" aria-label="Don't Trust Me — início"><span class="logo-face"><i></i><i></i><b></b></span><span class="wordmark"><small>DON’T</small><strong><em>TRUST</em> ME</strong></span></a>
    <span class="top-note">UM PEQUENO JOGO SOBRE GRANDES MENTIRAS.</span>
    <nav aria-label="Controles do jogo"><button id="audio-toggle" class="icon" aria-label="Ajustar música e volume" aria-expanded="false" title="Música e volume">♫</button><button id="sound" class="icon" aria-label="Desativar som" title="Som">♪</button><button id="restart" class="icon" aria-label="Reiniciar sala (R)" title="Reiniciar sala · R">↶</button><button id="pause" class="icon" aria-label="Pausar (Esc)" title="Pausar · Esc">Ⅱ</button></nav>
    <aside id="audio-settings" class="audio-settings" hidden><span>ARCADE / TRILHA ORIGINAL</span><label><input id="music-enabled" type="checkbox" ${sound.musicEnabled?'checked':''}> Música de fundo</label><label for="volume">Volume <output id="volume-value">${Math.round(sound.volume*100)}%</output></label><input id="volume" type="range" min="0" max="100" value="${Math.round(sound.volume*100)}" aria-label="Volume do áudio"><small>O som pausa quando você sai do jogo.</small></aside>
  </header>
  <div class="chapter"><button id="chapters" title="Selecionar fase"><span class="live-dot"></span><span id="chapter-label">SALA 01 / ${TOTAL}</span><span class="down">⌄</span></button><span id="chapter-title"></span><span class="attempts">TENTATIVAS <b id="deaths">01</b></span></div>
  <section class="viewport" aria-label="Don't Trust Me, jogo de plataforma">
    <canvas id="game" tabindex="-1" aria-label="Use A e D ou setas para andar, espaço para pular e E para entrar nas portas."></canvas>
    <div class="room-label">CÂMARA DE CONFIANÇA <span id="room-number">001</span></div>
    <div class="narrator"><div class="narrator-face"><i></i><i></i><b></b></div><div class="speech"><div class="speaker">O NARRADOR <span>● AO VIVO</span></div><p id="line" aria-live="polite"></p></div><span class="quote">”</span></div>
    <div id="hint-panel" class="hint-panel" hidden></div>
    <div id="clear-toast" class="clear-toast" role="status" hidden></div>
    <div id="fake" class="fake-dialog" hidden><span>PARABÉNS. VOCÊ CHEGOU.</span><h2>Só falta um clique.</h2><button id="fake-continue">CONTINUAR →</button><small>UMA MENSAGEM DO NARRADOR</small></div>
    <div class="world-caption"><span class="tiny-square"></span> CONFIE NOS SEUS OLHOS.</div>
    <div id="overlay" class="overlay"></div>
  </section>
  <div class="underbar"><div class="keyboard"><span><kbd>A</kbd><kbd>D</kbd> MOVER</span><span><kbd>ESPAÇO</kbd> PULAR</span><span><kbd>E</kbd> ENTRAR</span></div><button id="hint" class="hint-button">? <span>UMA PISTA?</span></button></div>
  <div class="touch" aria-label="Controles de toque"><div><button data-key="left" aria-label="Andar para esquerda">←</button><button data-key="right" aria-label="Andar para direita">→</button></div><div><button data-key="interact" aria-label="Entrar na porta">E</button><button data-key="jump" class="touch-jump" aria-label="Pular">↑</button></div></div>
  <footer><a id="collection" href="/">← VOLTAR À COLEÇÃO</a><div id="progress" class="progress"></div><span class="footer-note">NEM TUDO É MENTIRA. NEM TUDO É VERDADE.</span></footer>
</main>`;
const el=<T extends HTMLElement=HTMLElement>(selector:string)=>document.querySelector<T>(selector)!;
const renderer=new Renderer(el<HTMLCanvasElement>('#game'));
el<HTMLAnchorElement>('#collection').href=import.meta.env.DEV?`${location.protocol}//${location.hostname}:5173`:'/';
function persist(current=transition.next??game.level) {
  if(previewMode)return;
  save.deaths=game.deaths;save.redChoices=game.redChoices;save.current=current;save.sound=sound.enabled;save.music=sound.musicEnabled;save.volume=sound.volume;
  try { localStorage.setItem(SAVE_KEY,JSON.stringify(save)); } catch { /* Play remains available without storage. */ }
}
function release() { keys.clear();queuedJump=false;queuedInteract=false;input.left=false;input.right=false;input.jump=false;input.interact=false;document.querySelectorAll('.touch button').forEach(b=>b.classList.remove('held')); }
function say(text:string,seconds=3) {el('#line').textContent=text;lineUntil=time+seconds;}
function focusGame(){if(started&&!paused)el('#game').focus({preventScroll:true});}
function updateHUD() {
  el('#chapter-label').textContent=`SALA ${String(game.level+1).padStart(2,'0')} / ${TOTAL}`;
  el('#chapter-title').textContent=`ATO ${Math.floor(game.level/8)+1} · ${game.stage.title}`;
  el('#room-number').textContent=String(game.level+1).padStart(3,'0');
  el('#deaths').textContent=String(game.deaths+1).padStart(2,'0');
  el('#line').textContent=game.stage.line;lineUntil=0;
  el('#hint-panel').textContent=hintLevel===2?riddles[game.type].solution:`${riddles[game.type].inscription}\n\n${riddles[game.type].hint}`;
  el('#hint-panel').hidden=!hint;
  el('#hint').setAttribute('aria-pressed',String(hint));
  el('#hint span').textContent=hintLevel===1?'MAIS UMA PISTA?':hintLevel===2?'ESCONDER PISTA':'UMA PISTA?';
  el('#fake').hidden=game.level!==6 || !started || game.won;
  el('#progress').innerHTML=stages.map((_,i)=>`<span class="${i===game.level?'active':i<save.unlocked||save.completed?'done':''}" title="Sala ${i+1}"></span>`).join('');
  el('#sound').textContent=sound.enabled?'♪':'♩';
  el('#sound').setAttribute('aria-label',sound.enabled?'Desativar som':'Ativar som');
  el('#sound').setAttribute('aria-pressed',String(sound.enabled));
}
function start(level=game.level) {
  transition.cancel();el('#clear-toast').hidden=true;
  started=true;paused=false;overlay=null;hint=false;hintLevel=0;fakeClicks=0;lastMotion=time;idleCount=0;game.reset(level);actPage=Math.floor(level/8);release();sound.act=Math.floor(level/8);sound.unlock();persist();updateHUD();renderOverlay();
}
function setOverlay(next:typeof overlay) {overlay=next;paused=next!==null;release();renderOverlay();}
function renderOverlay() {
  const root=el('#overlay');root.hidden=overlay===null;
  sound.setPlaying(!document.hidden);el('#audio-settings').hidden=true;el('#audio-toggle').setAttribute('aria-expanded','false');
  if(!overlay) {root.innerHTML='';el('#pause').textContent='Ⅱ';focusGame();return;}
  el('#pause').textContent='▷';
  let content='';
  if(overlay==='intro') content=`<span class="eyebrow">EXPERIMENTO V.02 / 3 ATOS · ${TOTAL} SALAS</span><h1>Eu vou te guiar.<br><em>Você confia em mim?</em></h1><p>Mais regras. Mais mentiras. A mesma cara de inocente.<br>Algumas instruções são verdadeiras.<br>As outras… você descobre.</p><button class="primary" data-action="play">${save.unlocked||save.completed?'CONTINUAR EXPERIMENTO':'VAMOS DESCOBRIR'} <span>→</span></button><div class="modal-bottom"><button class="text-button" data-action="levels">ESCOLHER SALA</button><button class="text-button" data-action="listen">♫ OUVIR TRILHA</button></div>`;
  if(overlay==='pause') content=`<span class="eyebrow">ESSA PAUSA É DE VERDADE.</span><h1>Respire.<br><em>Ele pode esperar.</em></h1><p>Seu progresso está salvo neste navegador.</p><button class="primary" data-action="resume">VOLTAR AO JOGO <span>→</span></button><div class="modal-bottom"><button class="text-button" data-action="levels">ESCOLHER SALA</button><button class="text-button" data-action="restart">REINICIAR SALA</button></div>`;
  if(overlay==='levels') content=`<span class="eyebrow">ARQUIVO DO EXPERIMENTO</span><h1>Uma sala de cada vez.</h1><div class="act-tabs">${['A confiança','As regras','A desobediência'].map((name,i)=>`<button data-act="${i}" aria-pressed="${actPage===i}">ATO ${i+1}<small>${name}</small></button>`).join('')}</div><div class="level-grid">${stages.map((s,i)=>i<actPage*8||i>=actPage*8+8?'':`<button data-level="${i}" ${i>save.unlocked?'disabled':''}><b>${String(i+1).padStart(2,'0')}</b><span>${i>save.unlocked?'BLOQUEADA':s.title}</span><em>${i>save.unlocked?'×':'→'}</em></button>`).join('')}</div><button class="text-button" data-action="back">← VOLTAR</button>`;
  if(overlay==='finish') content=`<span class="eyebrow cyan">EXPERIMENTO CONCLUÍDO / ${TOTAL} DE ${TOTAL}</span><h1>Você confiou<br><em>em si mesmo.</em></h1><p>${game.redChoices?`Você escolheu a porta vermelha ${game.redChoices} ${game.redChoices===1?'vez':'vezes'}. Mas aprendeu a questionar.`:'Você chegou sem cair na conversa da porta vermelha.'}<br>Eu disse que ia te guiar. Não disse para onde.</p><div class="end-stats"><div><b>${game.deaths}</b><span>ERROS</span></div><div><b>${TOTAL}/${TOTAL}</b><span>SALAS</span></div><div><b>${Math.floor(sessionTime/60)}:${String(Math.floor(sessionTime%60)).padStart(2,'0')}</b><span>NESTA SESSÃO</span></div></div><button class="primary" data-action="again">DESCONFIAR OUTRA VEZ <span>↶</span></button><div class="modal-bottom"><button class="text-button" data-action="levels">REVISITAR SALAS</button><span>OBRIGADO POR JOGAR.</span></div>`;
  root.innerHTML=`<div class="modal ${overlay==='levels'?'level-modal':''}" role="dialog" aria-modal="true" aria-label="${overlay==='intro'?'Iniciar experimento':overlay==='levels'?'Escolher sala':overlay==='pause'?'Jogo pausado':'Sala concluída'}">${content}</div>`;
  root.querySelectorAll<HTMLButtonElement>('[data-level]').forEach(button=>button.onclick=()=>start(Number(button.dataset.level)));
  root.querySelectorAll<HTMLButtonElement>('[data-act]').forEach(button=>button.onclick=()=>{actPage=Number(button.dataset.act);renderOverlay();});
  root.querySelectorAll<HTMLButtonElement>('[data-action]').forEach(button=>button.onclick=()=>{
    const action=button.dataset.action;
    if(action==='play'||action==='restart') start();
    if(action==='resume') setOverlay(null);
    if(action==='levels') setOverlay('levels');
    if(action==='back') setOverlay(started?'pause':'intro');
    if(action==='listen')sound.unlock();
    if(action==='again') {game.deaths=0;game.redChoices=0;sessionTime=0;start(0);}
  });
  root.querySelector<HTMLButtonElement>('button:not(:disabled)')?.focus({preventScroll:true});
}
el('#hint').onclick=()=>{hintLevel=(hintLevel+1)%3;hint=hintLevel>0;updateHUD();focusGame();};
el('#sound').onclick=()=>{sound.enabled=!sound.enabled;sound.unlock();sound.sync();persist();updateHUD();focusGame();};
el('#audio-toggle').onclick=()=>{const panel=el('#audio-settings');panel.hidden=!panel.hidden;el('#audio-toggle').setAttribute('aria-expanded',String(!panel.hidden));if(panel.hidden)focusGame();};
el<HTMLInputElement>('#music-enabled').onchange=event=>{sound.musicEnabled=(event.target as HTMLInputElement).checked;sound.unlock();sound.sync();persist();};
el<HTMLInputElement>('#volume').oninput=event=>{sound.volume=Number((event.target as HTMLInputElement).value)/100;el('#volume-value').textContent=`${Math.round(sound.volume*100)}%`;sound.sync();persist();};
el('#restart').onclick=()=>{if(started) start();};
el('#pause').onclick=()=>{if(started&&overlay!=='finish') setOverlay(paused?null:'pause');};
el('#chapters').onclick=()=>setOverlay('levels');
el('.brand').onclick=e=>{e.preventDefault();setOverlay(started?'pause':'intro');};
el('#fake-continue').onclick=()=>{
  if(paused) return;
  fakeClicks++;game.x=105;game.y=446;game.vy=0;game.vx=0;
  say(fakeClicks===1?'Continua… aqui mesmo. Eu não prometi sair.':'Você ainda está pedindo a minha permissão?',4);
  sound.play('wrong');
};
const keyMap:Record<string,keyof Input>={ArrowLeft:'left',KeyA:'left',ArrowRight:'right',KeyD:'right',ArrowUp:'jump',KeyW:'jump',Space:'jump',KeyE:'interact'};
const keys=new Set<string>();
function syncKeys() {for(const key of Object.keys(input) as (keyof Input)[]) input[key]=[...keys].some(code=>keyMap[code]===key);}
window.addEventListener('keydown',event=>{
  if(event.code==='Escape') {if(started&&overlay!=='finish')setOverlay(paused?null:'pause');return;}
  if(event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement || event.target instanceof HTMLSelectElement || (event.target instanceof HTMLButtonElement && (event.code==='Space'||event.code==='Enter')))return;
  if(event.code==='KeyR'&&!event.repeat&&started&&!paused) {start();return;}
  if(keyMap[event.code]&&!paused) {
    event.preventDefault();keys.add(event.code);syncKeys();sound.unlock();
    if(!event.repeat&&keyMap[event.code]==='jump')queuedJump=true;
    if(!event.repeat&&keyMap[event.code]==='interact')queuedInteract=true;
  }
  if(event.code==='Tab'&&overlay) {
    const buttons=[...el('#overlay').querySelectorAll<HTMLButtonElement>('button:not(:disabled)')];
    const first=buttons[0],last=buttons.at(-1);
    if(event.shiftKey&&document.activeElement===first){event.preventDefault();last?.focus();}
    else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first?.focus();}
  }
});
window.addEventListener('keyup',event=>{keys.delete(event.code);syncKeys();});
window.addEventListener('blur',()=>{keys.clear();release();if(started&&!paused&&!game.won)setOverlay('pause');});
document.addEventListener('visibilitychange',()=>{sound.setPlaying(!document.hidden);if(document.hidden){keys.clear();release();if(started&&!paused&&!game.won)setOverlay('pause');}});
document.querySelectorAll<HTMLButtonElement>('[data-key]').forEach(button=>{
  const key=button.dataset.key as keyof Input;
  button.onpointerdown=event=>{if(paused)return;event.preventDefault();button.setPointerCapture(event.pointerId);input[key]=true;if(key==='jump')queuedJump=true;if(key==='interact')queuedInteract=true;button.classList.add('held');sound.unlock();};
  const up=()=>{input[key]=false;button.classList.remove('held');};
  button.onpointerup=up;button.onpointercancel=up;button.onlostpointercapture=up;
});
let previous=performance.now(),accumulator=0;
function frame(now:number) {
  const dt=Math.min((now-previous)/1000,.06);previous=now;time+=dt;
  if(!paused) {
    sessionTime+=dt;accumulator+=dt;
    while(accumulator>=1/120){game.step(1/120,{...input,jump:input.jump||queuedJump,interact:input.interact||queuedInteract});queuedJump=false;queuedInteract=false;accumulator-=1/120;}
    for(const event of game.events.splice(0)) {
      if(event!=='notice')sound.play(event);
      if(event==='notice')say(game.notice,4);
      if(event==='death'||event==='wrong') {persist();el('#deaths').textContent=String(game.deaths+1).padStart(2,'0');say(deathLine(game,event==='wrong'),3.5);}
      if(event==='button') say('Eu disse para não tocar. Estava falando sério.',4);
      if(event==='unlock') say(game.type==='energy'?'Olha só. Você não precisou esperar por mim.':'Trancada? Eu nunca disse trancada. Disse quase aberta.',3);
      if(event==='win') {
        save.unlocked=Math.max(save.unlocked,Math.min(LAST,game.level+1));
        if(game.level===LAST){save.completed=true;save.best=save.best===null?game.deaths:Math.min(save.best,game.deaths);}
        persist(game.level<LAST?game.level+1:game.level);updateHUD();
        if(game.level===LAST)setOverlay('finish');
        else {transition.begin(game.level,LAST);release();el('#clear-toast').textContent=`SALA ${String(game.level+1).padStart(2,'0')} CONCLUÍDA · ${game.stage.truth}`;el('#clear-toast').hidden=false;}
      }
    }
    if(lineUntil && time>lineUntil){el('#line').textContent=game.stage.line;lineUntil=0;}
    if(Math.abs(game.vx)>0||input.jump||input.interact)lastMotion=time;
    if(time-lastMotion>17&&!lineUntil&&game.type!=='stillness'){say(idleLine(game.level,idleCount++),4);lastMotion=time;}
  } else accumulator=0;
  const next=transition.tick(dt,paused);if(next!==null)start(next);
  renderer.draw(game,time,paused);requestAnimationFrame(frame);
}
document.addEventListener('pointerdown',()=>sound.unlock(),{once:true,capture:true});
window.addEventListener('keydown',()=>sound.unlock(),{once:true,capture:true});
updateHUD();renderOverlay();sound.unlock();if(previewMode)start(previewRoom-1);requestAnimationFrame(frame);





