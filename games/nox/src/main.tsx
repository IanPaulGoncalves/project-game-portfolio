import { Component, Suspense, lazy, useEffect, useRef, useState } from 'react';
import type { CSSProperties, PointerEvent as ReactPointerEvent, ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource/cinzel/latin-400.css';
import '@fontsource/cinzel/latin-600.css';
import '@fontsource/inter/latin-400.css';
import '@fontsource/inter/latin-500.css';
import '@fontsource/inter/latin-600.css';
import '@fontsource/inter/latin-700.css';
import { cue, enableAudio, setSoundScene, updateGameplayAudio } from './audio';
import type { SurvivalHud } from './survival';
import type { JournalEntry } from './story';
import { levels } from './levels';
import type { GameEvent, Input, Result, Run, Settings } from './play';
import './style.css';

const Labyrinth = lazy(() => import('./play').then(module => ({ default: module.Labyrinth })));

type IconName = 'rune' | 'arrow' | 'settings' | 'sound' | 'mute' | 'keyboard' | 'reset' | 'pause' | 'close' | 'mouse' | 'lock' | 'check' | 'spark';
const icons: Record<IconName, ReactNode> = {
  rune: <><path d="M12 1.8 20.8 12 12 22.2 3.2 12 12 1.8Z"/><path d="m12 7 4.3 5-4.3 5-4.3-5L12 7Z"/></>,
  arrow: <><path d="M4 12h15M13 6l6 6-6 6"/></>,
  settings: <><circle cx="12" cy="12" r="3"/><path d="M10 2h4l.6 2.5 2 .9 2.3-1.3 2.8 2.8-1.3 2.3.9 2 2.5.6v4l-2.5.6-.9 2 1.3 2.3-2.8 2.8-2.3-1.3-2 .9L14 26h-4l-.6-2.5-2-.9-2.3 1.3-2.8-2.8 1.3-2.3-.9-2L0 16v-4l2.7-.6.9-2-1.3-2.3 2.8-2.8 2.3 1.3 2-.9L10 2Z" transform="translate(2 0) scale(.83)"/></>,
  sound: <><path d="M11 5 6 9H3v6h3l5 4zM15 9a4 4 0 0 1 0 6m3-9a8 8 0 0 1 0 12"/></>,
  mute: <><path d="M11 5 6 9H3v6h3l5 4zm5 4 5 6m0-6-5 6"/></>,
  keyboard: <><rect x="2.5" y="5.5" width="19" height="13" rx="2"/><path d="M6 9h1m4 0h1m4 0h1M6 13h1m4 0h1m4 0h1m-8 3h5"/></>,
  reset: <><path d="M3 11a9 9 0 1 1 2.8 7M3 5v6h6"/></>,
  pause: <><path d="M9 5v14m6-14v14"/></>,
  close: <path d="m6 6 12 12M18 6 6 18"/>,
  mouse: <><rect x="6" y="3" width="12" height="18" rx="6"/><path d="M12 3v7m-6 1h12"/></>,
  lock: <><rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3m-4 4v3"/></>,
  check: <path d="m5 12 4 4L19 6"/>,
  spark: <path d="M12 2c.8 6.3 3.7 9.2 10 10-6.3.8-9.2 3.7-10 10-.8-6.3-3.7-9.2-10-10 6.3-.8 9.2-3.7 10-10Z"/>,
};

function Icon({ name, size = 20 }: { name: IconName; size?: number }) {
  return <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.45" strokeLinecap="round" strokeLinejoin="round">{icons[name]}</svg>;
}

const progressKey = 'nox-progress-v1';
const settingsKey = 'nox-settings-v1';
const defaultSettings: Settings = { brightness: 1, sensitivity: 1, volume: 0.65, motion: true, quality: 'auto' };
type Progress = Record<number, Result>;
type Panel = 'controls' | 'settings' | 'levels' | 'pause' | 'result' | 'caught' | 'diary' | 'code' | null;
const initialSurvival: SurvivalHud = {
  health: 100, stamina: 100, ammo: 0, armed: false, hidden: null, chasing: false, running: false, prompt: '', kills: 0,
  flashlight: true, battery: 100, packs: 0, powered: false, room: '', safe: false, fuses: 0, requiredFuses: 0, escape: 0, trapped: false,
};

function readStorage<T>(key: string, fallback: T): T {
  try { return JSON.parse(localStorage.getItem(key) ?? 'null') ?? fallback; }
  catch { return fallback; }
}

function saveStorage(key: string, value: unknown) {
  try { localStorage.setItem(key, JSON.stringify(value)); }
  catch { /* Private or full storage does not interrupt the game. */ }
}

function releaseMouse() {
  if (document.pointerLockElement) document.exitPointerLock();
}

function formatTime(seconds: number) {
  return `${Math.floor(seconds / 60).toString().padStart(2, '0')}:${(seconds % 60).toString().padStart(2, '0')}`;
}

const stageNumber = (index: number) => String(index + 1).padStart(2, '0');
const moveKeys = ['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'shift', 'f'];

function App() {
  const [progress, setProgress] = useState<Progress>(() => readStorage(progressKey, {}));
  const [settings, setSettings] = useState<Settings>(() => ({ ...defaultSettings, ...readStorage(settingsKey, {}) }));
  const [run, setRun] = useState<Run | null>(null);
  const [panel, setPanel] = useState<Panel>(null);
  const [charges, setCharges] = useState(3);
  const [seals, setSeals] = useState(0);
  const [effect, setEffect] = useState<{ id: number; duration: number } | null>(null);
  const [toast, setToast] = useState('');
  const [result, setResult] = useState<Result | null>(null);
  const [locked, setLocked] = useState(false);
  const [graphicsError, setGraphicsError] = useState(false);
  const [sceneError, setSceneError] = useState('');
  const [sceneReady, setSceneReady] = useState(false);
  const [visible, setVisible] = useState(!document.hidden);
  const [touched, setTouched] = useState(false);
  const [audioReady, setAudioReady] = useState(false);
  const [survival, setSurvival] = useState<SurvivalHud>(initialSurvival);
  const [journal, setJournal] = useState<JournalEntry[]>(() => readStorage('nox-journal-v1', []));
  const [codeValue, setCodeValue] = useState('');
  const [codeError, setCodeError] = useState('');
  const [hurt, setHurt] = useState(0);
  const [performance, setPerformance] = useState({ fps: 0, calls: 0, triangles: 0, resolution: 1.25 });
  const input = useRef<Input>({ keys: new Set(), lookX: 0, lookY: 0, pulse: false, interact: false, attack: false,
    flashlight: false, reloadBattery: false, code: null }).current;
  const scene = useRef<HTMLDivElement>(null);
  const drag = useRef<{ id: number; x: number; y: number } | null>(null);
  const toastTimer = useRef<number>(0);
  const serial = useRef(0);
  const completed = levels.filter((_, i) => progress[i]).length;
  const nextLevel = levels.findIndex((_, i) => !progress[i]);
  const level = run ? levels[run.level] : null;
  const active = !!run && sceneReady && visible && !panel && !graphicsError;

  useEffect(() => saveStorage(progressKey, progress), [progress]);
  useEffect(() => saveStorage(settingsKey, settings), [settings]);
  useEffect(() => saveStorage('nox-journal-v1', journal), [journal]);
  useEffect(() => () => window.clearTimeout(toastTimer.current), []);
  useEffect(() => {
    setSoundScene(run ? active ? 'game' : 'paused' : 'menu', settings.volume);
  }, [run !== null, active, settings.volume]);

  function clearInput() {
    input.keys.clear();
    input.lookX = input.lookY = 0;
    input.pulse = false;
    input.interact = false;
    input.attack = false;
    input.flashlight = false;
    input.reloadBattery = false;
    input.code = null;
    drag.current = null;
  }

  function start(index: number, attempts = 1) {
    enableAudio();
    setAudioReady(true);
    updateGameplayAudio({ chasing: false, running: false, hidden: false });
    clearInput();
    window.clearTimeout(toastTimer.current);
    setToast('');
    setResult(null);
    setGraphicsError(false);
    setSceneReady(false);
    setSeals(0);
    setSurvival({ ...initialSurvival, powered: !levels[index].powerRequired, requiredFuses: levels[index].powerRequired ? 2 : 0 });
    setHurt(0);
    setEffect(null);
    setCharges(levels[index].charges);
    setRun({ id: ++serial.current, level: index, attempts });
    setPanel(null);
  }

  function menu() {
    releaseMouse();
    clearInput();
    setRun(null);
    setPanel(null);
  }

  function open(next: Panel) {
    clearInput();
    setPanel(next);
    if (next) releaseMouse();
  }

  function announce(message: string, duration = 3100) {
    setToast(message);
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(''), duration);
  }

  function handleEvent(event: GameEvent) {
    if (!run || !level) return;
    switch (event.type) {
      case 'ready':
        setSceneReady(true);
        break;
      case 'pulse':
        cue('pulse', settings.volume);
        setCharges(event.left);
        setEffect({ id: ++serial.current, duration: event.duration });
        break;
      case 'seal':
        cue('seal', settings.volume);
        setSeals(event.count);
        announce(event.count === level.seals.length ? 'O portal azul está aberto.' : 'Selo encontrado.');
        break;
      case 'trap':
        cue('trap', settings.volume);
        setEffect(null);
        setRun(current => current && { ...current, attempts: current.attempts + 1 });
        announce('Passagem falsa. Você voltou ao início.');
        break;
      case 'locked':
        announce('Encontre os selos para abrir o portal.');
        break;
      case 'empty':
        announce('Os pulsos desta tentativa acabaram.');
        break;
      case 'survival':
        setSurvival(event.hud);
        break;
      case 'performance':
        setPerformance({ fps: event.fps, calls: event.calls, triangles: event.triangles, resolution: event.resolution });
        break;
      case 'notice':
        cue(event.notice.kind, undefined, event.notice.position);
        if (event.notice.entry) {
          const entry = event.notice.entry;
          setJournal(current => [...current.filter(item => item.id !== entry.id), entry]);
        }
        if (event.notice.kind === 'code') {
          setCodeValue(''); setCodeError(''); open('code');
        } else if (event.notice.kind === 'code-error') {
          setCodeError(event.notice.message); open('code');
        }
        if (event.notice.message) announce(event.notice.message, event.notice.kind === 'room' ? 8500 : 4200);
        if (event.notice.kind === 'damage' || event.notice.hurt) setHurt(value => value + 1);
        break;
      case 'caught':
        setSurvival(current => ({ ...current, health: 0 }));
        open('caught');
        break;
      case 'finish':
        cue('finish', settings.volume);
        setResult(event.result);
        setProgress(previous => {
          if (previous[run.level]?.mapRevision === event.result.mapRevision &&
            previous[run.level]?.seconds <= event.result.seconds) return previous;
          return { ...previous, [run.level]: event.result };
        });
        open('result');
        break;
    }
  }

  useEffect(() => {
    let hadLock = document.pointerLockElement === scene.current && scene.current !== null;
    function lockChanged() {
      const captured = scene.current !== null && document.pointerLockElement === scene.current;
      setLocked(captured);
      if (hadLock && !captured) {
        clearInput();
        setPanel(current => current ?? 'pause');
      }
      hadLock = captured;
    }
    function mouseMove(event: MouseEvent) {
      if (!active || document.pointerLockElement !== scene.current || !scene.current) return;
      input.lookX += event.movementX;
      input.lookY += event.movementY;
    }
    function keyDown(event: KeyboardEvent) {
      if (!run || event.altKey || event.ctrlKey || event.metaKey) return;
      const key = event.key.toLowerCase();
      if (key === 'escape' && active) {
        event.preventDefault();
        open('pause');
        return;
      }
      if (!active) return;
      if (moveKeys.includes(key)) {
        event.preventDefault();
        input.keys.add(key);
      }
      if (key === 'e' && !event.repeat) input.pulse = true;
      if (key === 'f' && !event.repeat) input.interact = true;
      if (key === 'j' && !event.repeat) open('diary');
      if (key === 't' && !event.repeat) input.flashlight = true;
      if (key === 'b' && !event.repeat) input.reloadBattery = true;
      if (key === ' ') {
        event.preventDefault();
        if (!event.repeat) input.attack = true;
      }
      if (key === 'r' && !event.repeat) start(run.level, run.attempts + 1);
    }
    function keyUp(event: KeyboardEvent) { input.keys.delete(event.key.toLowerCase()); }
    function blur() { clearInput(); }
    function visibilityChanged() {
      setVisible(!document.hidden);
      if (document.hidden && active) open('pause');
    }
    document.addEventListener('pointerlockchange', lockChanged);
    document.addEventListener('mousemove', mouseMove);
    window.addEventListener('keydown', keyDown);
    window.addEventListener('keyup', keyUp);
    window.addEventListener('blur', blur);
    document.addEventListener('visibilitychange', visibilityChanged);
    return () => {
      document.removeEventListener('pointerlockchange', lockChanged);
      document.removeEventListener('mousemove', mouseMove);
      window.removeEventListener('keydown', keyDown);
      window.removeEventListener('keyup', keyUp);
      window.removeEventListener('blur', blur);
      document.removeEventListener('visibilitychange', visibilityChanged);
    };
  }, [run, active, input]);

  function lookStart(event: ReactPointerEvent<HTMLDivElement>) {
    if (!active || event.button !== 0) return;
    if (document.pointerLockElement === scene.current) {
      input.attack = true;
      return;
    }
    if (event.pointerType === 'touch') setTouched(true);
    drag.current = { id: event.pointerId, x: event.clientX, y: event.clientY };
    event.currentTarget.setPointerCapture(event.pointerId);
    if (event.pointerType === 'mouse' && event.currentTarget.requestPointerLock) {
      try {
        const request = event.currentTarget.requestPointerLock();
        void request?.catch(() => {});
      } catch { /* Dragging is available when pointer lock is restricted. */ }
    }
  }

  function lookMove(event: ReactPointerEvent<HTMLDivElement>) {
    const point = drag.current;
    if (!active || !point || point.id !== event.pointerId || document.pointerLockElement === scene.current) return;
    const scale = event.pointerType === 'touch' ? 1.85 : 1;
    input.lookX += (event.clientX - point.x) * scale;
    input.lookY += (event.clientY - point.y) * scale;
    point.x = event.clientX;
    point.y = event.clientY;
  }

  const toggleSound = () => {
    enableAudio();
    if (!audioReady) {
      setAudioReady(true);
      if (settings.volume === 0) setSettings(current => ({ ...current, volume: defaultSettings.volume }));
      return;
    }
    setSettings(current => ({ ...current, volume: current.volume ? 0 : defaultSettings.volume }));
  };

  return (
    <main className={`app ${run ? 'in-game' : 'at-menu'} ${touched ? 'touched' : ''}`} data-motion={settings.motion}
      data-armed={survival.armed} data-hidden={Boolean(survival.hidden)} data-chasing={survival.chasing && !survival.safe}
      data-fps={performance.fps} data-draw-calls={performance.calls} data-triangles={performance.triangles}
      data-resolution={performance.resolution}
      onPointerDownCapture={event => {
        if ((event.target as Element).closest('.music-start')) return;
        enableAudio();
        setAudioReady(true);
      }}>
      <div className="screen" inert={panel !== null}>
        {!run && <div className="menu-art" aria-hidden="true" />}
        {run && level && (
          <div className="world" ref={scene} onPointerDown={lookStart} onPointerMove={lookMove}
            onPointerUp={() => { drag.current = null; }} onPointerCancel={() => { drag.current = null; }}
            aria-label="Labirinto em três dimensões">
            <GraphicsBoundary key={graphicsError ? 'failed' : 'ready'} onError={error => {
              setSceneError(/fetch|import|module|loading chunk/i.test(error.message)
                ? 'Não foi possível carregar os arquivos da cena. Recarregue o jogo para atualizar os recursos.'
                : /webgl|context|gpu/i.test(error.message)
                  ? 'O navegador não conseguiu criar a cena WebGL. Tente recarregar ou usar outro navegador com aceleração gráfica.'
                  : 'A cena encontrou um erro ao iniciar. Recarregue para tentar novamente.');
              setGraphicsError(true);
            }}>
              {!graphicsError && <Suspense fallback={<div className="webgl-error">Abrindo o labirinto…</div>}>
                <Labyrinth level={level} run={run} input={input} settings={settings} active={active} onEvent={handleEvent} />
              </Suspense>}
            </GraphicsBoundary>
            {graphicsError && <div className="webgl-error" role="alert">{sceneError}<button className="primary" onClick={() => location.reload()}>Recarregar jogo</button><button className="secondary" onClick={menu}>Voltar ao menu</button></div>}
          </div>
        )}
        {run && !sceneReady && !graphicsError && <div className="world-loading" role="status">Preparando a iluminação…</div>}
        <div className="vignette" aria-hidden="true" />
        <header className="topbar">
          <button className="brand" aria-label={run ? 'Voltar ao menu de NOX' : 'NOX'} onClick={run ? menu : undefined}>
            <span className="brand-rune"><Icon name="rune" size={22} /></span>
            <span>NOX</span>
          </button>
          {run && level && (
            <div className="stage-hud">
              <span className="eyebrow">Fase {stageNumber(run.level)} <span className="stage-total">/ {levels.length}</span></span>
              <strong>{level.name}</strong>
              <div className="stage-marks" aria-hidden="true">
                {levels.map((_, i) => <i key={i} className={i === run.level ? 'current' : progress[i] ? 'done' : ''} />)}
              </div>
            </div>
          )}
          <div className="top-actions">
            {run && <button className="icon-button" title="Reiniciar fase (R)" aria-label="Reiniciar fase" onClick={() => start(run.level, run.attempts + 1)}><Icon name="reset" /></button>}
            {!run && <button className={`icon-button ${audioReady ? '' : 'music-start'}`}
              title={!audioReady ? 'Ouvir música do menu' : settings.volume ? 'Silenciar' : 'Ativar som'}
              aria-label={!audioReady ? 'Ouvir música do menu' : settings.volume ? 'Silenciar' : 'Ativar som'} onClick={toggleSound}>
              <Icon name={settings.volume ? 'sound' : 'mute'} />{!audioReady && <span>Ouvir trilha</span>}
            </button>}
            <button className="icon-button" title="Configurações" aria-label="Configurações" onClick={() => open('settings')}><Icon name="settings" /></button>
            {run && <button className="icon-button pause-button" title="Pausar (Esc)" aria-label="Pausar" onClick={() => open('pause')}><Icon name="pause" /></button>}
          </div>
        </header>

        {!run ? (
          <>
            <section className="title-content" aria-labelledby="title">
              <div className="eyebrow title-kicker"><Icon name="rune" size={15} /> Exploração e sobrevivência em 3D</div>
              <h1 id="title">N<span>O</span>X</h1>
              <p className="subtitle">O Labirinto das Luzes</p>
              <p className="intro">A luz é escassa. Investigue salas esquecidas, poupe as pilhas e escute o silêncio. Algo pode estar seguindo seus passos.</p>
              <div className="title-actions">
                <button className="primary" onClick={() => start(Math.max(0, nextLevel))}>{nextLevel > 0 ? 'Continuar jornada' : 'Entrar no labirinto'}<Icon name="arrow" /></button>
                <button className="secondary" onClick={() => open('controls')}><Icon name="keyboard" /> Controles</button>
                {journal.length > 0 && <button className="secondary" onClick={() => open('diary')}>Diário</button>}
              </div>
            </section>
            <footer className="menu-footer">
              <button className="progress-button" onClick={() => open('levels')}>
                <span className="progress-label"><span>Seu progresso</span><span>{String(completed).padStart(2, '0')} / {levels.length}</span></span>
                <span className="progress-bar" aria-hidden="true">{levels.map((_, i) => <i key={i} className={progress[i] ? 'done' : i === nextLevel ? 'next' : ''} />)}</span>
              </button>
              <div className="quick-guide" aria-label="Atalhos do jogo">
                <span><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> <span>Mover</span></span>
                <span><kbd>E</kbd> <span>Pulso de luz</span></span>
                <span><kbd>Shift</kbd> <span>Correr</span></span>
              </div>
            </footer>
          </>
        ) : level && !graphicsError && (
          <>
            <div className="objective">
              <div className="objective-icon"><Icon name="rune" size={24} /></div>
              <div>
                <span className="eyebrow">Objetivo</span>
                <p>{level.seals.length > seals ? 'Encontre os selos.' : !survival.powered ? survival.fuses < survival.requiredFuses ? 'Encontre fusíveis (' + survival.fuses + '/' + survival.requiredFuses + ').' : 'Leve os fusíveis ao gerador.' : 'Encontre a saída.'}</p>
                {level.seals.length > 0 && <div className="seal-count" aria-label={`${seals} de ${level.seals.length} selos`}>
                  {level.seals.map((_, i) => <span key={i} className={i < seals ? 'collected' : ''}><Icon name="rune" size={13} /></span>)}
                </div>}
              </div>
            </div>
            <div className="crosshair" aria-hidden="true" />
            {survival.room && <div className="room-label">{survival.room}</div>}
            <div className={`threat-indicator ${survival.chasing && !survival.safe ? 'danger' : ''}`} role="status">
              {survival.safe ? <><i />Área protegida</> : survival.hidden ? <><i />{survival.chasing ? 'Escondido · aguarde' : 'Escondido · silêncio'}</> :
                survival.chasing ? <><i />Você está sendo perseguido</> : null}
            </div>
            {survival.hidden && <div className="hiding-mask" aria-hidden="true" />}
            {hurt > 0 && <div key={hurt} className="damage-wash" aria-hidden="true" />}
            <div className="guide-toast" role="status">{toast || (run.level === 0 && !survival.armed ?
              'T controla a lanterna. F interage. B troca as pilhas.' : level.hint)}</div>
            {survival.prompt && <button className="interaction-prompt"
              onPointerDown={event => { event.currentTarget.setPointerCapture(event.pointerId); input.keys.add('f'); input.interact = true; }}
              onPointerUp={() => input.keys.delete('f')} onPointerCancel={() => input.keys.delete('f')}
              onLostPointerCapture={() => input.keys.delete('f')}
              onClick={event => { if (event.detail === 0) input.interact = true; }}>
              <kbd>F</kbd>{survival.prompt}
              {survival.trapped && <><span className="escape-number">{survival.escape}%</span><i className="escape-progress" style={{ width: survival.escape + '%' }} /></>}
            </button>}
            {!locked && !touched && <div className="capture-hint"><Icon name="mouse" size={15} /> Clique na cena para olhar</div>}
            <div className="player-orb" aria-hidden="true"><i /><i /><i /><b /></div>
            {effect && <div key={effect.id} className="pulse-wash" aria-hidden="true" style={{ '--pulse-time': `${effect.duration}s`, animationPlayState: active ? 'running' : 'paused' } as CSSProperties} />}
            <div className="move-hud">
              <div className="move-grid">
                {['w', 'a', 's', 'd'].map(key => (
                  <button key={key} className={`key-${key}`} aria-label={{ w: 'Andar para frente', a: 'Mover à esquerda', s: 'Andar para trás', d: 'Mover à direita' }[key]}
                    onPointerDown={event => { event.currentTarget.setPointerCapture(event.pointerId); input.keys.add(key); }}
                    onLostPointerCapture={() => input.keys.delete(key)}
                    onPointerUp={() => input.keys.delete(key)} onPointerCancel={() => input.keys.delete(key)}>{key.toUpperCase()}</button>
                ))}
              </div>
              <span className="eyebrow">Movimento</span>
            </div>
            <div className="survival-hud">
              <div className="vital" data-low={survival.health <= 34}><span>Vida</span><meter min="0" max="100" value={survival.health} /><span>{survival.health}</span></div>
              <div className="vital stamina" data-low={survival.stamina < 28}><span>Fôlego</span><meter min="0" max="100" value={survival.stamina} /><span>{survival.stamina}</span></div>
              <div className="weapon-status">{survival.armed ? <>Besta de luz <strong>{survival.ammo}</strong><span>virotes</span></> : 'Explore as salas e escute os corredores'}</div>
            </div>
            <div className="flashlight-hud" data-low={survival.battery < 20}>
              <button aria-label={survival.flashlight ? 'Desligar lanterna' : 'Ligar lanterna'}
                onClick={() => { input.flashlight = true; }}>
                <kbd>T</kbd><span>Lanterna <strong>{survival.battery}%</strong></span><i className={survival.flashlight ? 'on' : ''} />
              </button>
              <button aria-label={`Trocar pilhas. ${survival.packs} disponíveis`} onClick={() => { input.reloadBattery = true; }}>
                <kbd>B</kbd><span>Pilhas <strong>{survival.packs}</strong></span>
              </button>
              <button onClick={() => open('diary')}><kbd>J</kbd><span>Diário <strong>{journal.length}</strong></span></button>
            </div>
            <div className="survival-actions">
              {!survival.hidden && <button className={survival.running ? 'is-running' : ''}
                onPointerDown={event => { event.currentTarget.setPointerCapture(event.pointerId); input.keys.add('shift'); }}
                onLostPointerCapture={() => input.keys.delete('shift')}
                onPointerUp={() => input.keys.delete('shift')} onPointerCancel={() => input.keys.delete('shift')}>
                <kbd>Shift</kbd>Correr
              </button>}
              {survival.armed && !survival.hidden && <button onClick={() => { input.attack = true; }}><kbd>Espaço</kbd>Atirar</button>}
            </div>
            <button className="pulse-button" onClick={() => { input.pulse = true; }} aria-label={`Emitir pulso de luz. ${charges} disponíveis`}>
              <span className="pulse-copy"><span><kbd>E</kbd> Pulso de luz</span><small>Revela o caminho por instantes</small></span>
              <span className="charge" data-empty={charges === 0} style={{ '--fill': `${charges / level.charges * 100}%` } as CSSProperties}>{charges}</span>
            </button>
          </>
        )}
      </div>

      {panel && (
        <Modal title={{ controls: 'Controles', settings: 'Configurações', levels: 'Escolher fase', pause: 'Jogo pausado', caught: 'A escuridão alcançou você', diary: 'Diário da Aurora', code: 'Armário de provisões', result: run?.level === levels.length - 1 ? 'A última saída' : 'Saída encontrada' }[panel]}
          eyebrow={panel === 'result' && run ? `Fase ${stageNumber(run.level)} concluída` : undefined}
          onClose={panel === 'result' || panel === 'caught' ? menu : () => open(null)} wide={panel === 'levels'}>
          {panel === 'diary' && <div className="journal-pages">
            {journal.length === 0 ? <p className="modal-note">Procure anotações nos arquivos e uma gravação no santuário.</p> :
              journal.map(entry => <article key={entry.id}><h3>{entry.title}</h3><p>{entry.text}</p></article>)}
          </div>}
          {panel === 'code' && <form className="stack" onSubmit={event => {
            event.preventDefault();
            const attempt = codeValue;
            open(null);
            input.code = attempt;
          }}>
            <p className="modal-note code-note">A combinação está nas anotações do arquivo.</p>
            <label className="code-label">Combinação<input className="code-input" inputMode="numeric" pattern="[0-9]{4}" maxLength={4} required
              value={codeValue} onChange={event => setCodeValue(event.target.value.replace(/[^0-9]/g, ''))} aria-describedby="code-error" /></label>
            <p id="code-error" className="code-error" role="status">{codeError}</p>
            <button className="primary" type="submit">Abrir armário<Icon name="lock" /></button>
          </form>}
          {panel === 'controls' && (
            <>
              <div className="controls-list">
                <div><span>Andar</span><span><kbd>W</kbd> <kbd>A</kbd> <kbd>S</kbd> <kbd>D</kbd></span></div>
                <div><span>Olhar ao redor</span><span><Icon name="mouse" size={17} /> Mouse ou setas <kbd>←</kbd> <kbd>→</kbd></span></div>
                <div><span>Emitir pulso de luz</span><span><kbd>E</kbd></span></div>
                <div><span>Lanterna / Trocar pilhas</span><span><kbd>T</kbd><kbd>B</kbd></span></div>
                <div><span>Correr</span><span><kbd>Shift</kbd></span></div>
                <div><span>Pegar item / Esconder / Sair</span><span><kbd>F</kbd></span></div>
                <div><span>Atirar com a besta</span><span><kbd>Espaço</kbd> ou clique</span></div>
                <div><span>Diário</span><span><kbd>J</kbd></span></div>
                <div><span>Reiniciar / Pausar</span><span><kbd>R</kbd> <kbd>Esc</kbd></span></div>
              </div>
              <p className="modal-note">Investigue as salas, abra gavetas, leia pistas e acione geradores com F. Procure pilhas para a lanterna e armas nas galerias mais profundas. Segure F para sair de armadilhas mecânicas. Tábuas frágeis cedem na corrida. Sinos podem ser acionados com um tiro para distrair criaturas. O santuário oferece proteção. Use os botões na tela para jogar pelo celular.</p>
            </>
          )}
          {panel === 'settings' && (
            <div className="settings-list">
              <Slider label="Brilho" value={settings.brightness} min={0.65} max={1.8} onChange={brightness => setSettings({ ...settings, brightness })} />
              <Slider label="Sensibilidade da câmera" value={settings.sensitivity} min={0.35} max={2.2} onChange={sensitivity => setSettings({ ...settings, sensitivity })} />
              <Slider label="Volume" value={settings.volume} min={0} max={1} onChange={volume => setSettings({ ...settings, volume })} />
              <label className="quality-select"><span>Qualidade gráfica</span><select value={settings.quality} onChange={event => setSettings({ ...settings, quality: event.target.value as Settings['quality'] })}>
                <option value="auto">Automática</option><option value="low">Desempenho</option><option value="high">Alta</option>
              </select></label>
              {run && performance.fps > 0 && <output className="performance-status">{performance.fps} FPS · resolução {Math.round(performance.resolution * 100)}%</output>}
              <label className="toggle"><span>Movimento da câmera ao andar</span><input type="checkbox" checked={settings.motion} onChange={event => setSettings({ ...settings, motion: event.target.checked })} /></label>
              <button className="text-button" onClick={() => setSettings(defaultSettings)}>Restaurar padrões</button>
              <p className="audio-credit">Áudio da besta por <a href="https://opengameart.org/content/crossbow-sounds" target="_blank" rel="noreferrer">HolgiB</a> · <a href="https://creativecommons.org/licenses/by/3.0/" target="_blank" rel="noreferrer">CC BY 3.0</a></p>
            </div>
          )}
          {panel === 'levels' && (
            <div className="level-list">
              {levels.map((item, i) => {
                const available = i === 0 || Boolean(progress[i - 1]) || Boolean(progress[i]);
                return <button key={item.name} disabled={!available} onClick={() => start(i)}>
                  <span className="level-number">{stageNumber(i)}</span><span>{item.name}</span>
                  <Icon name={progress[i] ? 'check' : available ? 'arrow' : 'lock'} size={17} />
                </button>;
              })}
            </div>
          )}
          {panel === 'pause' && run && (
            <div className="stack">
              <button className="primary" onClick={() => open(null)}>Retomar<Icon name="arrow" /></button>
              <button className="secondary" onClick={() => start(run.level, run.attempts + 1)}><Icon name="reset" /> Reiniciar fase</button>
              <button className="secondary" onClick={() => open('controls')}><Icon name="keyboard" /> Controles</button>
              <button className="text-button" onClick={menu}>Voltar ao menu</button>
            </div>
          )}
          {panel === 'caught' && run && <div className="stack">
            <p className="modal-note caught-note">Quebre a linha de visão e entre em um armário ou baú. Investigue as salas, conserve a lanterna e procure armas nas galerias mais profundas.</p>
            <button className="primary" onClick={() => start(run.level, run.attempts + 1)}>Tentar novamente<Icon name="reset" /></button>
            <button className="secondary" onClick={menu}>Voltar ao menu</button>
          </div>}
          {panel === 'result' && run && result && (
            <>
              {run.level === levels.length - 1 && <p className="modal-note final-note">Você atravessou os dez labirintos de NOX.</p>}
              <div className="result-stats">
                <div><strong>{formatTime(result.seconds)}</strong><span>Tempo</span></div>
                <div><strong>{result.pulses}</strong><span>Pulsos</span></div>
                <div><strong>{result.attempts}</strong><span>Tentativas</span></div>
              </div>
              {result.kills !== undefined && <p className="kills-result">{result.kills} criatura{result.kills === 1 ? '' : 's'} abatida{result.kills === 1 ? '' : 's'}</p>}
              <div className="stack">
                {run.level < levels.length - 1 && <button className="primary" onClick={() => start(run.level + 1)}>Próxima fase<Icon name="arrow" /></button>}
                <button className="secondary" onClick={menu}>Voltar ao menu</button>
              </div>
            </>
          )}
        </Modal>
      )}
    </main>
  );
}

function Slider({ label, value, min, max, onChange }: { label: string; value: number; min: number; max: number; onChange: (value: number) => void }) {
  return <label className="slider"><span>{label}<output>{Math.round(value * 100)}%</output></span>
    <input type="range" min={min} max={max} step={0.05} value={value} onChange={event => onChange(event.target.valueAsNumber)} />
  </label>;
}

function Modal({ title, eyebrow, wide, onClose, children }: { title: string; eyebrow?: string; wide?: boolean; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    (dialog?.querySelector<HTMLInputElement>('.code-input') ?? dialog)?.focus();
    return () => dialog?.close();
  }, []);
  return <dialog ref={ref} className={`dialog ${wide ? 'wide' : ''}`} tabIndex={-1} aria-labelledby="dialog-title"
    onCancel={event => { event.preventDefault(); onClose(); }}
    onClick={event => { if (event.target === event.currentTarget) onClose(); }}>
    <div className="dialog-inner">
      <button className="icon-button dialog-close" onClick={onClose} aria-label="Fechar"><Icon name="close" /></button>
      {eyebrow && <div className="eyebrow dialog-eyebrow"><Icon name="spark" size={15} />{eyebrow}</div>}
      <h2 id="dialog-title">{title}</h2>
      {children}
    </div>
  </dialog>;
}

class GraphicsBoundary extends Component<{ onError: (error: Error) => void; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch(error: Error) { console.error('NOX: falha na cena', error); this.props.onError(error); }
  render() { return this.state.failed ? null : this.props.children; }
}

createRoot(document.getElementById('root')!).render(<App />);
