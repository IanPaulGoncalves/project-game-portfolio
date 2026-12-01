import { roomMap, platformAt, sawAt, type Platform } from './maps';
export type { Platform } from './maps';
export const W = 1200;
export const H = 620;
export const FLOOR = 490;
export const SAVE_KEY = 'dont-trust-me-v1';
export type Input = { left: boolean; right: boolean; jump: boolean; interact: boolean };
export const stages = [
  { title: 'Um começo honesto', line: 'Apenas ande até a porta.', clue: 'Às vezes, uma porta é só uma porta.', truth: 'Eu disse a verdade. Era fácil confiar, não era?', type: 'walk' },
  { title: 'Um pequeno salto de fé', line: 'Não pule. Confie em mim.', clue: 'Palavras não constroem pontes.', truth: 'Você confiou nos seus olhos. Boa escolha.', type: 'gap' },
  { title: 'Sua cor favorita', line: 'A porta vermelha é segura.', clue: 'Observe o que escapa por baixo das portas.', truth: 'Vermelho nunca foi uma promessa de segurança.', type: 'doors' },
  { title: 'Curiosidade tem um preço', line: 'Não toque no botão.', clue: 'Há um fio entre o botão e os espinhos.', truth: 'Viu? Eu também sei dizer a verdade.', type: 'button' },
  { title: 'O tempo não resolve tudo', line: 'Espere cinco segundos. Eu abro.', clue: 'A energia vem dos seus passos. Continue andando.', truth: 'Você fez acontecer. Eu só fiquei olhando.', type: 'energy' },
  { title: 'O outro lado da história', line: 'Você já sabe jogar.', clue: 'As setas no chão contam o que mudou.', truth: 'Mesmas teclas. Outra perspectiva.', type: 'reverse' },
  { title: 'Termos e desconfianças', line: 'Clique em CONTINUAR para sair.', clue: 'Essa janela não é uma parede. Caminhe até a saída.', truth: 'Você não precisa da minha permissão para sair.', type: 'interface' },
  { title: 'Pulo em manutenção', line: 'Pule. É a única saída.', clue: 'O pulo foi desligado. E no painel acende uma ponte.', truth: 'O botão estava quebrado. Sua cabeça, felizmente, não.', type: 'nojump' },
  { title: 'Deixa comigo', line: 'Você precisa apertar pular.', clue: 'A placa amarela funciona como uma mola. Apenas ande.', truth: 'Às vezes o chão dá uma ajudinha.', type: 'spring' },
  { title: 'Cabeça nas nuvens', line: 'Pule sem parar. É mais seguro.', clue: 'Os dentes no teto não alcançam quem anda no chão.', truth: 'Uma boa ideia também precisa de espaço.', type: 'ceiling' },
  { title: 'O que os olhos não veem', line: 'Não existe chão nesse buraco.', clue: 'A poeira está pousando no vazio. Siga as pequenas luzes.', truth: 'Invisível não é a mesma coisa que inexistente.', type: 'invisible' },
  { title: 'Pressa para quê?', line: 'Corra. O tempo está acabando.', clue: 'Fique parado na área azul por três segundos.', truth: 'Não fazer nada também é uma escolha.', type: 'stillness' },
  { title: 'Uma saída tímida', line: 'A saída fica sempre à direita.', clue: 'Se a porta mudar de ideia, você também pode mudar.', truth: 'Ela só queria ver você voltar.', type: 'flee' },
  { title: 'Falta de gravidade', line: 'Um salto curto resolve.', clue: 'A gravidade está fraca. Segure o pulo para atravessar.', truth: 'Seu peso não mudou. As regras, sim.', type: 'moon' },
  { title: 'Uma segunda chance', line: 'Você só pode pular uma vez.', clue: 'Solte e aperte pular de novo enquanto estiver no ar.', truth: 'Eu não disse que sabia contar.', type: 'double' },
  { title: 'Sinal fechado', line: 'Vermelho significa: acelere.', clue: 'Pare quando a luz vermelha acender. Verde permite andar.', truth: 'Talvez eu devesse perder minha habilitação.', type: 'traffic' },
  { title: 'Ordem é só uma opinião', line: 'A ordem é um, dois, três.', clue: 'O cabo mostra 2 → 1 → 3. Use E perto de cada terminal.', truth: 'Os números estavam certos. Só embaralhei um pouco.', type: 'sequence' },
  { title: 'A chave da questão', line: 'A porta já está aberta.', clue: 'Pegue a chave suspensa. Um salto basta para alcançá-la.', truth: 'Detalhes. Uma chave é só um pequeno detalhe.', type: 'key' },
  { title: 'Um passo atrás', line: 'Jamais volte pelo caminho.', clue: 'Passe pelo marco à direita e volte até a marca à esquerda.', truth: 'Às vezes recuar é o que abre o caminho.', type: 'backtrack' },
  { title: 'Teclas com outras ideias', line: 'O espaço continua pulando.', clue: 'O símbolo E ↑ no chão revela a nova tecla de salto.', truth: 'Eu disse espaço. Não disse qual botão ocupava esse espaço.', type: 'swap' },
  { title: 'Não solte minha mão', line: 'Solte todos os botões no buraco.', clue: 'Segure E enquanto anda. A ponte só existe com esse contato.', truth: 'Nesse caso, insistir era exatamente a solução.', type: 'hold' },
  { title: 'Piso de confiança', line: 'Essa ponte é completamente sólida.', clue: 'O brilho vermelho e as rachaduras denunciam o piso falso.', truth: 'O desenho era ótimo. A engenharia, nem tanto.', type: 'fakefloor' },
  { title: 'O preço da pressa', line: 'Pode ir com calma. Sem pressa.', clue: 'E no terminal abre a porta por 5,8 segundos. Atravesse pelos patamares.', truth: 'Eu teria avisado sobre o prazo. Teria.', type: 'timer' },
  { title: 'Você já me conhece', line: 'Nada mudou. Pode confiar.', clue: 'Pegue a chave no salto. Ative o terminal 2, depois o 1. Após o 2, os controles se invertem e o pulo desliga.', truth: 'Dessa vez, quem aprendeu a jogar com as regras foi você.', type: 'finale' },
] as const;
export type Event = 'jump' | 'death' | 'wrong' | 'win' | 'button' | 'unlock' | 'notice' | 'key' | 'switch' | 'blocked';
export class Game {
  level = 0;
  x = 105; y = FLOOR - 44; vx = 0; vy = 0;
  width = 28; height = 44;
  grounded = true; elapsed = 0; distance = 0; deaths = 0; redChoices = 0;
  triggered = false; energy = 0; won = false; dead = 0; doorCooldown = 0;
  jumpHeld = false; interactHeld = false; coyote = 0; buffer = 0;
  events: Event[] = [];
  notice = ''; bridge = false; key = false; shifted = false; switches: number[] = []; jumps = 0;
  still = 0; timer = 0; denied = 0;
  support: string | null = null;
  get map() { return roomMap(this.type); }
  get exitY() { return this.map.exitY; }
  get hazards() { return this.map.saws.map(s=>sawAt(s,this.elapsed)); }
  get movingPlatforms() { return this.map.movers.filter(()=>this.type!=='hold'||this.bridgeActive).map(m=>platformAt(m,this.elapsed)); }
  get terminalNodes() { return this.map.terminals.length?this.map.terminals:this.terminals.map(x=>({x,y:FLOOR})); }
  get type() { return this.stage.type; }
  get reversed() { return this.type === 'reverse' || (this.type === 'finale' && this.shifted); }
  get jumpDisabled() { return this.type === 'nojump' || (this.type === 'finale' && this.shifted); }
  get signalRed() { return this.elapsed % 5 >= 2.8; }
  get gapEnd() { return this.type === 'moon' ? 790 : this.type === 'double' ? 820 : 620; }
  get bridgeActive() { return this.type === 'invisible' || this.bridge; }
  get terminals() { return this.type === 'sequence' ? [300,550,800] : this.type === 'finale' ? [300,850] : this.type === 'nojump' || this.type === 'timer' ? [280] : []; }
  announce(text: string) { this.notice = text; this.events.push('notice'); }
  get stage() { return stages[this.level]; }
  get gap() { return ['gap','doors','reverse','nojump','spring','invisible','moon','double','swap','hold','fakefloor'].includes(this.type); }
  get platforms(): Platform[] {
    const floor = this.map.floor.length ? [...this.map.floor] : this.gap
      ? [{ x: 28, y: FLOOR, w: 414, h: 130 }, { x: this.gapEnd, y: FLOOR, w: 1172-this.gapEnd, h: 130 }]
      : [{ x: 28, y: FLOOR, w: 1144, h: 130 }];
    if(this.gap && this.bridgeActive && !this.map.floor.length) floor.push({x:442,y:FLOOR,w:this.gapEnd-442,h:8,ghost:true});
    return [...floor,...this.movingPlatforms];
  }
  get open() {
    if(this.type==='energy') return this.energy>=1;
    if(this.type==='stillness') return this.still>=3;
    if(this.type==='sequence') return this.switches.length===3;
    if(this.type==='key') return this.key;
    if(this.type==='backtrack') return this.bridge;
    if(this.type==='timer') return this.timer>0;
    if(this.type==='finale') return this.key && this.switches.length===2;
    return true;
  }
  get exitX() { return this.type === 'doors' ? 1060 : this.type==='finale' || (this.type==='flee' && this.shifted) ? 180 : this.type==='flee'? 970 : 1030; }
  reset(level = this.level) {
    this.level = Math.min(stages.length - 1, Math.max(0, level));
    this.x = 105; this.y = FLOOR - this.height; this.vx = 0; this.vy = 0;
    this.grounded = true; this.elapsed = 0; this.distance = 0; this.triggered = false;
    this.energy = 0; this.won = false; this.dead = 0; this.doorCooldown = 0;
    this.jumpHeld = false; this.interactHeld = false; this.buffer = 0; this.coyote = 0;
    this.events = [];
    this.notice='';this.bridge=false;this.key=false;this.shifted=false;this.switches=[];this.jumps=0;
    this.still=0;this.timer=0;this.denied=0;
    this.support=null;
  }
  fail(wrong = false) {
    if (this.dead || this.won) return;
    this.deaths++; this.dead = 0.5; this.events.push(wrong ? 'wrong' : 'death');
    if (wrong) this.redChoices++;
  }
  step(dt: number, input: Input) {
    if (this.won) return;
    if (this.dead > 0) {
      this.dead -= dt;
      if (this.dead <= 0) { const deaths = this.deaths; const red = this.redChoices; this.reset(); this.deaths = deaths; this.redChoices = red; }
      return;
    }
    const previousPlatforms=this.platforms;
    this.elapsed += dt;
    if(this.grounded&&this.support) {
      const before=previousPlatforms.find(p=>p.id===this.support),after=this.platforms.find(p=>p.id===this.support);
      if(before&&after){this.x+=after.x-before.x;this.y+=after.y-before.y;}
    }
    this.timer=Math.max(0,this.timer-dt);this.denied=Math.max(0,this.denied-dt);
    const interactPressed = input.interact && !this.interactHeld;
    this.interactHeld = input.interact;
    const jumpInput = this.type==='swap'?input.interact:input.jump;
    if(this.type==='hold') this.bridge=input.interact;
    this.doorCooldown = Math.max(0, this.doorCooldown - dt);
    if (jumpInput && !this.jumpHeld) {
      if(this.jumpDisabled) { this.events.push('blocked');this.announce('O serviço de pulo está fora do ar. Tente pensar sem ele.'); }
      else this.buffer = 0.13;
    }
    this.jumpHeld = jumpInput;
    this.buffer = Math.max(0, this.buffer - dt);
    this.coyote = this.grounded ? 0.1 : Math.max(0, this.coyote - dt);
    const direction = Number(input.right) - Number(input.left);
    this.vx = direction * 255 * (this.reversed ? -1 : 1);
    if (this.buffer > 0 && (this.coyote > 0 || (this.type==='double' && this.jumps<2))) {
      this.vy = -640; this.grounded = false; this.coyote = 0; this.buffer = 0;
      this.jumps++;
      this.events.push('jump');
    }
    if(this.type==='spring' && this.grounded && this.x>365 && this.x<440) {
      this.vy=-760;this.grounded=false;this.events.push('jump');
    }
    if (!jumpInput && this.vy < -220 && this.type!=='spring') this.vy += 1700 * dt;
    const oldX = this.x;
    this.x = Math.max(34, Math.min(W - 34 - this.width, this.x + this.vx * dt));
    const moved = Math.abs(this.x - oldX);
    this.distance += moved;
    if (this.type === 'energy' && this.grounded) {
      const before = this.energy;
      this.energy = Math.min(1, this.energy + moved / 1050);
      if (before < 1 && this.energy >= 1) this.events.push('unlock');
    }
    const oldFeet = this.y + this.height;
    this.vy += (this.type==='moon'?800:1450) * dt;
    this.y += this.vy * dt;
    this.grounded = false;
    this.support=null;
    for (const p of this.platforms) {
      const oldPlatform=p.id?previousPlatforms.find(old=>old.id===p.id):p;
      if (this.x + this.width > p.x && this.x < p.x + p.w && this.vy >= 0 && oldFeet <= Math.max(p.y,oldPlatform?.y??p.y) + 2 && this.y + this.height >= p.y) {
        this.y = p.y - this.height; this.vy = 0; this.grounded = true;this.jumps=0;this.support=p.id??null;
      }
    }
    for(const saw of this.hazards) {
      const nearestX=Math.max(this.x,Math.min(saw.x,this.x+this.width)),nearestY=Math.max(this.y,Math.min(saw.y,this.y+this.height));
      if(Math.hypot(saw.x-nearestX,saw.y-nearestY)<saw.r-3){this.fail();return;}
    }
    if (this.y > 580) { this.fail(); return; }
    if (this.level === 3 && this.x + this.width > 515 && this.x < 575 && this.grounded && !this.triggered) {
      this.triggered = true; this.events.push('button');
    }
    if (this.level === 3 && this.triggered && this.x + this.width > 725 && this.x < 925 && this.y + this.height > FLOOR - 27) { this.fail(); return; }
    if(this.type==='ceiling' && this.x>335 && this.x<790 && this.y<385) {this.fail();return;}
    if(this.type==='traffic' && this.signalRed && moved>0.1 && this.x>400 && this.x<865) {this.fail();return;}
    if(this.type==='timer' && this.x+28>650 && this.x<735 && this.y+44>465) {this.fail();return;}
    if(this.type==='stillness' && this.still<3) {
      if(this.x>840 && this.x<940 && moved<.01 && this.grounded) {
        this.still+=dt;if(this.still>=3){this.events.push('unlock');this.announce('Olha só. Você ficou parado e o mundo não acabou.');}
      } else this.still=0;
    }
    if(this.type==='flee' && !this.shifted && this.x>830) {this.shifted=true;this.announce('A porta mudou de ideia. Você não muda nunca?');this.events.push('switch');}
    if(this.type==='backtrack') {
      if(this.x>850 && !this.shifted){this.shifted=true;this.announce('Você chegou longe. Será que consegue voltar?');}
      if(this.shifted && this.x<420 && !this.bridge){this.bridge=true;this.events.push('unlock');}
    }
    if((this.type==='key'||this.type==='finale') && !this.key && Math.abs(this.x+14-this.map.key.x)<32 && Math.abs(this.y+18-this.map.key.y)<32) {
      this.key=true;this.events.push('key');this.announce('Você achou. Eu estava guardando para depois.');
    }
    if(interactPressed) {
      const terminal=this.terminalNodes.findIndex(node=>Math.abs(this.x+14-node.x)<43 && Math.abs(this.y+this.height-node.y)<10 && this.grounded);
      if(terminal>=0) {
        if(this.type==='nojump'){this.bridge=!this.bridge;this.events.push('switch');this.announce(this.bridge?'Uma ponte. Eu ia sugerir isso.':'Você desligou a ponte. Foi de propósito?');}
        if(this.type==='timer'){this.timer=5.8;this.events.push('switch');}
        if(this.type==='sequence'||this.type==='finale') {
          const order=this.type==='sequence'?[1,0,2]:[1,0];
          if(this.switches.includes(terminal)) {
            this.switches=this.type==='finale'?[]:this.switches.slice(0,this.switches.indexOf(terminal));
            this.shifted=this.type==='finale'&&this.switches.includes(1);
            this.events.push('switch');this.announce('Até uma decisão pode ser desfeita. Eu não devia ter contado.');
          } else if(this.switches.length<order.length) {
            if(terminal===order[this.switches.length]) {this.switches.push(terminal);this.events.push('switch');if(this.type==='finale'&&terminal===1){this.shifted=true;this.announce('Agora tudo ao contrário. E sem pular. Um último favor.');}if(this.switches.length===order.length)this.events.push('unlock');}
            else {this.switches=[];if(this.type==='finale')this.shifted=false;this.announce('Essa ordem não. A primeira decisão voltou a ser possível.');this.events.push('blocked');}
          }
        }
      }
    }
    if (this.level === 2 && Math.abs(this.x + this.width / 2 - 820) < 38 && this.grounded && interactPressed) { this.fail(true); return; }
    const nearDoor = Math.abs(this.x + this.width / 2 - this.exitX) < 38;
    if (nearDoor && this.grounded && Math.abs(this.y+this.height-this.exitY)<8 && this.open && (interactPressed || (this.level !== 2 && Math.abs(this.vx) > 0))) {
      this.won = true; this.events.push('win');
    }
  }
}

