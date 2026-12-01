import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
const source=ts.transpileModule(readFileSync(new URL('../src/audio.ts',import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText;
const {Sound}=await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'));
let voices=0;
class Param {
  value=0;
  setValueAtTime(v,t){assert.ok(Number.isFinite(v)&&Number.isFinite(t));this.value=v;}
  exponentialRampToValueAtTime(v,t){assert.ok(v>0&&Number.isFinite(v)&&Number.isFinite(t));this.value=v;}
  setTargetAtTime(v,t,k){assert.ok(Number.isFinite(v)&&Number.isFinite(t)&&k>0);this.value=v;}
}
class Node {
  gain=new Param();frequency=new Param();
  connect(){}
  start(t){assert.ok(Number.isFinite(t));voices++;}
  stop(t){assert.ok(Number.isFinite(t));}
}
globalThis.AudioContext=class {
  currentTime=0;sampleRate=48000;state='running';destination={};
  createGain(){return new Node();}createOscillator(){return new Node();}createBiquadFilter(){return new Node();}createBufferSource(){return new Node();}
  createBuffer(){return {getChannelData:()=>new Float32Array(7200)};}
  resume(){return Promise.resolve();}
};
const sound=new Sound();sound.unlock();await Promise.resolve();assert.equal(voices,0,'contexto ainda inativo não agenda notas');
sound.setPlaying(true);assert.ok(sound.timer);const timer=sound.timer;sound.unlock();await Promise.resolve();assert.equal(sound.timer,timer,'gestos não duplicam o sequenciador');
for(const screen of ['menu','pausa','seletor','transição','final']) {sound.setPlaying(true);assert.equal(sound.timer,timer,`${screen} mantém a trilha contínua`);assert.ok(sound.master.gain.value>0);}
for(let act=0;act<3;act++){sound.act=act;for(let t=0;t<34;t+=.1){sound.context.currentTime+=.1;sound.schedule();}}
assert.ok(voices>1800,'três atos geram trilha completa com notas e percussão válidas');
sound.musicEnabled=false;sound.sync();assert.equal(sound.timer,null,'desligar música interrompe o agendamento');
const before=voices;sound.play('jump');assert.ok(voices>before,'efeitos funcionam com música desligada');
sound.setPlaying(false);assert.equal(sound.master.gain.value,0,'ocultar a aba silencia a saída');
sound.musicEnabled=true;sound.setPlaying(true);assert.ok(sound.timer);sound.enabled=false;sound.sync();assert.equal(sound.timer,null);assert.equal(sound.master.gain.value,0);
console.log('Trilha dos três atos, continuidade nos menus, notas finitas, efeitos, aba oculta, mute e sequenciador único — OK');
