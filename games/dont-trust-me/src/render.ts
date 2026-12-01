import { Game, W, H, FLOOR } from './engine';

const red = '#ff3d58', cyan = '#38d8f6';
export class Renderer {
  ctx: CanvasRenderingContext2D;
  constructor(public canvas: HTMLCanvasElement) {
    this.ctx = canvas.getContext('2d')!;
    canvas.width = W * 1.5; canvas.height = H * 1.5;
    this.ctx.scale(1.5, 1.5); this.ctx.imageSmoothingEnabled = false;
  }
  rect(x: number, y: number, w: number, h: number, color: string) {
    this.ctx.fillStyle = color; this.ctx.fillRect(Math.round(x), Math.round(y), w, h);
  }
  glow(x: number, y: number, r: number, color: string) {
    const c = this.ctx; const g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, color); g.addColorStop(1, 'transparent'); c.fillStyle = g; c.fillRect(x-r, y-r, r*2, r*2);
  }
  face(x: number, y: number, size: number, color: string) {
    const u = size / 12;
    this.rect(x + u, y, u * 1.5, u * 2.5, color); this.rect(x + u * 8.5, y, u * 1.5, u * 2.5, color);
    this.rect(x, y + u * 5, u * 2, u * 1.4, color); this.rect(x + u * 9, y + u * 5, u * 2, u * 1.4, color);
    this.rect(x + u * 1.5, y + u * 6, u * 8, u * 1.5, color);
  }
  text(text: string, x: number, y: number, color = '#706a85', size = 11, align: CanvasTextAlign = 'left') {
    const c = this.ctx; c.font = `${size}px "Courier New", monospace`; c.fillStyle = color; c.textAlign = align; c.fillText(text, x, y);
  }
  door(x: number, color: string, time: number, locked = false, floor=FLOOR, anonymous=false) {
    const c = this.ctx, y = floor - 118;
    this.glow(x, floor - 35, 145, color === red ? '#ff244323' : '#32d8ff20');
    c.save(); c.shadowColor = color; c.shadowBlur = 18;
    this.rect(x-36, y+8, 72, 110, color); this.rect(x-28, y, 56, 118, color);
    c.shadowBlur = 0;
    this.rect(x-29, y+12, 58, 106, '#12101d'); this.rect(x-23, y+6, 46, 112, '#11101a');
    const gradient = c.createLinearGradient(x-20,y,x+25,floor);
    gradient.addColorStop(0, color === red ? '#72142a' : '#103f55'); gradient.addColorStop(1, '#171423');
    c.fillStyle = gradient; c.fillRect(x-23,y+13,46,105);
    this.rect(x+13,y+70,5,10,locked ? '#81798f' : color); this.rect(x+10,y+73,10,4,locked ? '#81798f' : color);
    this.rect(x-26,floor-3,52,3,locked ? '#665d79' : color);
    if (!locked) {
      for(let i=0;i<7;i++) { const py=floor-((time*18+i*19)%100); c.globalAlpha=(1-(floor-py)/110)*0.65; this.rect(x-45+(i*31%90),py,2,2,color); }
    }
    c.restore();
    this.text(anonymous?'◇':locked ? 'TRANCADA' : '◇', x, y - 15, locked ? '#756982' : color, 10, 'center');
  }
  draw(game: Game, time: number, paused: boolean) {
    const c = this.ctx;
    c.clearRect(0,0,W,H); this.rect(0,0,W,H,'#0b0b14');
    this.glow(220,360,320,game.map.tint+'55'); this.glow(1040,420,310,game.map.tint+'35');
    this.text(game.map.name.toUpperCase(),60,180,'#9b84b544',10);
    // Reproducible masonry: no texture downloads or frame-dependent randomness.
    for(let row=0;row<10;row++) for(let col=0;col<23;col++) {
      const hash = (row*17+col*31)%19;
      if(hash<9) this.rect(col*62-(row%2)*31, 125+row*48, 58, 44, hash<3 ? '#161420' : '#12111c');
    }
    for(let x=90;x<W;x+=250) {
      this.rect(x,230,18,260,'#0a0a1233'); this.rect(x-7,228,32,9,'#25203355');
    }
    c.save(); c.translate(540,302); c.rotate(-.12); this.face(-74,-34,164,'#84243a15'); c.restore();
    // The stepped room outline echoes the reference image.
    c.strokeStyle='#49405f'; c.lineWidth=4; c.beginPath(); c.moveTo(28,FLOOR); c.lineTo(28,265); c.lineTo(64,265); c.lineTo(64,220); c.lineTo(102,220); c.lineTo(102,194); c.lineTo(330,194); c.stroke();
    c.beginPath(); c.moveTo(886,216); c.lineTo(1090,216); c.lineTo(1090,248); c.lineTo(1140,248); c.lineTo(1140,285); c.lineTo(1172,285); c.lineTo(1172,FLOOR); c.stroke();
    // Hanging lamps and their soft pools of light.
    for(const [x,top] of [[185,194],[956,216]]) {
      this.rect(x-2,top,4,103,'#3c354d');
      c.fillStyle='#444052'; c.beginPath(); c.moveTo(x-23,323); c.lineTo(x-8,300); c.lineTo(x+8,300); c.lineTo(x+23,323); c.fill();
      this.rect(x-24,323,48,4,'#e4dfec'); this.glow(x,346,105,'#b9a4e414');
      const light=c.createLinearGradient(x,327,x,490); light.addColorStop(0,'#d1c9ee0c'); light.addColorStop(1,'#d1c9ee00'); c.fillStyle=light;
      c.beginPath();c.moveTo(x-20,327);c.lineTo(x+20,327);c.lineTo(x+113,490);c.lineTo(x-113,490);c.fill();
    }
    for(let i=0;i<32;i++) {
      const x=(i*137+Math.sin(time*.13+i)*20)%W, y=210+(i*47+time*(2+i%4))%300;
      c.globalAlpha=.08+Math.sin(time+i)*.04; this.rect(x,y,i%3===0?2:1,2,'#d9d1ed');
    }
    c.globalAlpha=1;
    // Wiring is a fair clue: pressure plate activates the spikes.
    if(game.level===3) {
      c.strokeStyle=game.triggered ? red : '#694b64'; c.lineWidth=2;c.beginPath();c.moveTo(545,498);c.lineTo(545,535);c.lineTo(825,535);c.lineTo(825,499);c.stroke();
      for(let x=735;x<930;x+=24) this.rect(x,489,14,4,'#ff3d5835');
    }
    for(const p of game.platforms) {
      if(p.ghost) continue;
      if(p.h<30){
        this.rect(p.x,p.y,p.w,p.h,p.id?'#614c2b':'#352c44');
        this.rect(p.x,p.y,p.w,4,p.id?'#edbd70':'#c7bbdc');
        for(let x=p.x+8;x<p.x+p.w-5;x+=16)this.rect(x,p.y+8,7,3,p.id?'#b18746':'#77618d');
        continue;
      }
      this.rect(p.x,p.y,p.w,p.h,'#15131f');
      for(let i=0;i<p.w/32;i++) {
        const h=14+(i*17%31); this.rect(p.x+i*32,p.y+8,28,h,i%3?'#201b2c':'#282035');
        this.rect(p.x+i*32+4,p.y+55,22,17,'#100f19');
      }
      this.rect(p.x,p.y,p.w,4,'#c7bbdc'); this.rect(p.x,p.y+4,p.w,3,'#72637f');
      this.rect(p.x,p.y+8,p.w,1,'#e4dcf51c');
    }
    if(game.gap&&!game.map.floor.length) {
      this.rect(440,FLOOR,4,85,'#a394bd');this.rect(game.gapEnd-4,FLOOR,4,85,'#a394bd');this.rect(440,572,game.gapEnd-440,4,'#a394bd');
      this.glow(530,559,90,'#ff23402b');
      for(let x=448;x<game.gapEnd-4;x+=24) this.spike(x,572,time);
      this.text('↓',530,526,'#f0456055',18,'center');
    }
    if(game.map.floor.length) {
      const bases=game.map.floor.filter(p=>p.h>=100).sort((a,b)=>a.x-b.x);
      for(let i=0;i<bases.length-1;i++) {
        const start=bases[i].x+bases[i].w,end=bases[i+1].x;
        this.rect(start,575,end-start,3,'#675070');
        for(let x=start+4;x<end-15;x+=24)this.spike(x,575,time);
      }
    }
    if(game.level===3) {
      this.rect(515,485,60,5,game.triggered?red:'#6a3d4e'); this.rect(520,479,50,6,game.triggered?'#b62a43':red);
      this.glow(545,486,50,'#ff345b18'); this.text('NÃO TOQUE',545,464,'#936c7b',10,'center');
      if(game.triggered) for(let x=730;x<925;x+=24) this.spike(x,FLOOR,time);
    }
    if(game.level===4) {
      this.rect(450,417,180,8,'#272133');this.rect(450,417,180*game.energy,8,cyan);
      this.text(`RESERVA ${Math.floor(game.energy*100)}%`,540,404,'#7db6c5',11,'center');
    }
    if(game.level===5) {
      this.text('ꓷ   |   A',250,430,'#c9bdde',18,'center');
    }
    this.puzzles(game,time);
    if(game.level===2) this.door(820,red,time,false,FLOOR,true);
    this.door(game.exitX,cyan,time,!game.open,game.exitY,game.level===2);
    const near = Math.abs(game.x+14-game.exitX)<75 || (game.level===2 && Math.abs(game.x+14-820)<60);
    if(near && game.grounded) this.text(game.open?'[ E ] ENTRAR':game.type==='energy'?'ANDE PARA GERAR ENERGIA':'PORTA TRANCADA',game.x+14,game.y-24, '#d7cee4',10,'center');
    // White, block-built little protagonist with a walking cycle and expressive eyes.
    if(!game.dead || Math.floor(time*24)%2) {
      c.save(); c.translate(Math.round(game.x),Math.round(game.y));
      c.shadowColor='#dfd4fb';c.shadowBlur=13;
      const bob=game.grounded&&Math.abs(game.vx)>0?Math.sin(time*18)*1.5:0;
      this.rect(-3,bob+3,34,28,'#f0ecfa');this.rect(1,bob,26,34,'#f0ecfa');
      c.shadowBlur=0;
      const look=game.vx>0?3:game.vx<0?-3:0;
      this.rect(7+look,9+bob,4,8,'#181423');this.rect(19+look,9+bob,4,8,'#181423');
      const walk=game.grounded&&game.vx!==0?Math.sin(time*18)*4:0;
      this.rect(3,32,7,12+walk,'#e0daec');this.rect(19,32,7,12-walk,'#e0daec');c.restore();
    }
    if(game.dead) { c.globalAlpha=game.dead*.24;this.rect(0,0,W,H,red);c.globalAlpha=1; }
    if(paused) { this.rect(0,0,W,H,'#08071066'); }
    // Subtle CRT scanlines, without motion or a flicker effect.
    c.globalAlpha=.09; for(let y=0;y<H;y+=4) this.rect(0,y,W,1,'#000'); c.globalAlpha=1;
  }
  spike(x: number,y: number,time: number) {
    this.rect(x,y-10,22,10,red);this.rect(x+4,y-19,14,10,red);this.rect(x+8,y-28+Math.sin(time*3)*1,6,13,red);
  }
  puzzles(game: Game,time:number) {
    const c=this.ctx, type=game.type;
    for(const mover of game.map.movers) {
      c.strokeStyle='#b6925244';c.lineWidth=1;c.setLineDash([4,7]);c.beginPath();
      if(mover.axis==='x'){c.moveTo(mover.x-mover.range+mover.w/2,mover.y+8);c.lineTo(mover.x+mover.range+mover.w/2,mover.y+8);}
      else {c.moveTo(mover.x+mover.w/2,mover.y-mover.range);c.lineTo(mover.x+mover.w/2,mover.y+mover.range);}
      c.stroke();c.setLineDash([]);
    }
    for(const saw of game.hazards) {
      this.glow(saw.x,saw.y,65,'#ff34541c');c.save();c.translate(saw.x,saw.y);c.rotate(game.elapsed*3);
      c.fillStyle='#dd3b55';c.beginPath();
      for(let i=0;i<24;i++){const a=i*Math.PI/12,r=i%2?saw.r-6:saw.r;c.lineTo(Math.cos(a)*r,Math.sin(a)*r);}c.closePath();c.fill();
      c.fillStyle='#3b1c30';c.beginPath();c.arc(0,0,7,0,Math.PI*2);c.fill();c.restore();
    }
    if(game.bridgeActive&&game.gap&&!game.map.floor.length) {
      c.globalAlpha=type==='invisible'?.3:1;
      this.rect(442,FLOOR,game.gapEnd-442,4,cyan);
      for(let x=450;x<game.gapEnd;x+=18)this.rect(x,FLOOR+7,8,2,'#2b687b');c.globalAlpha=1;
    }
    if(type==='hold'&&!game.bridgeActive)for(let x=350;x<825;x+=24)this.rect(x,480,4,2,'#38d8f633');
    if(type==='fakefloor') {
      this.rect(442,FLOOR,178,4,'#99718b');
      for(let x=451;x<620;x+=25){this.rect(x,FLOOR-2,4,6,red);this.rect(x+4,FLOOR+4,8,2,red);}
    }
    for(const [i,node] of game.terminalNodes.entries()) {
      const {x,y}=node;
      const active=type==='nojump'?game.bridge:type==='timer'?game.timer>0:game.switches.includes(i);
      const color=active?cyan:'#d5a1f4';
      this.glow(x,y-30,45,active?'#38d8f61b':'#c77eff12');
      this.rect(x-12,y-37,24,36,'#393046');this.rect(x-15,y-45,30,22,'#6b5080');this.rect(x-11,y-41,22,12,color);
      this.text(String(i+1),x,y-32,'#201027',10,'center');
      if(Math.abs(game.x+14-x)<60)this.text('[ E ]',x,y-58,color,10,'center');
    }
    if(type==='sequence'||type==='finale') {
      for(let i=0;i<(type==='sequence'?3:2);i++)this.rect(540+i*18,300,8,8,game.switches.length>i?cyan:'#594067');
    }
    if(type==='nojump'||(type==='finale'&&game.shifted))this.text('↑ ×',200,355,red,20,'center');
    if(type==='spring') {
      this.rect(365,482,65,8,'#ffc560');
      this.text('↑ ↑ ↑',395,465,'#ffc560',20,'center');
    }
    if(type==='ceiling') {
      c.save();c.translate(0,350);c.scale(1,-1);for(let x=345;x<790;x+=24)this.spike(x,0,time);c.restore();
    }
    if(type==='stillness') {
      this.rect(840,487,128,3,cyan);this.glow(900,450,100,'#38d8f615');
      this.rect(840,405,120,5,'#2c263c');this.rect(840,405,120*Math.min(1,game.still/3),5,cyan);
      for(let i=0;i<3;i++)this.rect(881+i*14,392,6,6,game.still>i?cyan:'#3c4c66');
    }
    if(type==='moon')this.text('☾',800,270,'#38d8f64f',45,'center');
    if(type==='double')for(let i=0;i<2;i++)this.rect(260+i*18,355,8,8,game.jumps<=i?'#ffc560':'#594067');
    if(type==='traffic') {
      const color=game.signalRed?red:'#76edab';
      this.glow(610,345,150,game.signalRed?'#ff405b15':'#76edab15');
      this.rect(560,320,100,45,'#2e263b');this.rect(570,330,80,25,color);
      this.text('●',610,347,'#100f1a',15,'center');
      this.rect(400,FLOOR-2,465,2,color+'88');this.text('ÁREA MONITORADA',630,421,'#8c739b',10,'center');
      this.text(`${(5-game.elapsed%5).toFixed(1)}s`,610,387,color,11,'center');
    }
    if((type==='key'||type==='finale')&&!game.key) {
      const {x}=game.map.key,y=game.map.key.y+Math.sin(time*3)*3;this.glow(x,y,45,'#ffca601f');
      c.strokeStyle='#ffc560';c.lineWidth=4;c.strokeRect(x-17,y-7,13,13);this.rect(x-2,y-2,20,4,'#ffc560');this.rect(x+11,y+1,4,8,'#ffc560');
    }
    if(game.key)this.text('◆ CHAVE COLETADA',1040,295,'#ffc560',11,'center');
    if(type==='backtrack') {
      this.rect(850,430,4,60,game.shifted?cyan:'#b88ad9');this.rect(400,475,40,5,game.bridge?cyan:'#7f5d9d');
    }
    if(type==='swap')this.text('E · ↑',280,350,'#ffc56066',18,'center');
    if(type==='timer') {
      this.text(game.timer>0?`${game.timer.toFixed(1)}s`:'⌛',1030,320,game.timer>0?cyan:red,23,'center');
      for(let x=650;x<735;x+=24)this.spike(x,FLOOR,time);
    }
    if(type==='finale'&&game.shifted)this.text('ꓷ | A     ↑ ×',570,410,red,17,'center');
  }
}

