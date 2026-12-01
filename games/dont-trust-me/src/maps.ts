export type Platform = { x:number; y:number; w:number; h:number; id?:string; ghost?:boolean };
export type Mover = Platform & { axis:'x'|'y'; range:number; speed:number; phase:number };
export type Saw = { x:number; y:number; r:number; axis:'x'|'y'; range:number; speed:number; phase:number };
export type RoomMap = { name:string; tint:string; floor:Platform[]; movers:Mover[]; saws:Saw[]; exitY:number; key:{x:number;y:number}; terminals:{x:number;y:number}[] };
const slab=(x:number,y:number,w:number,h=18):Platform=>({x,y,w,h});
const rooms=new Map<string,RoomMap>();
export function roomMap(type:string):RoomMap {
  const cached=rooms.get(type);if(cached)return cached;
  const map:RoomMap={name:'A câmara',tint:'#47345f',floor:[],movers:[],saws:[],exitY:490,key:{x:570,y:365},terminals:[]};
  const themes:Record<string,[string,string]>={walk:['A antecâmara','#3b3550'],gap:['A cisterna','#34385e'],doors:['A sala das promessas','#623144'],button:['A oficina dos fios','#5d3d48'],energy:['O dínamo esquecido','#2a5458'],reverse:['O espelho rachado','#5f416f'],interface:['O palco das palavras','#603951'],nojump:['A casa das asas','#4a4b60'],ceiling:['O teto faminto','#593440'],invisible:['A ponte dos ausentes','#2e555c'],stillness:['O santuário do silêncio','#365c5c'],traffic:['O vigia das cores','#594c43'],swap:['A tipografia perdida','#53405f'],fakefloor:['A galeria do falsário','#63384b'],finale:['A sala das promessas quebradas','#594164']};
  if(themes[type])[map.name,map.tint]=themes[type];
  if(type==='sequence') {
    map.name='O arquivo suspenso';map.tint='#69518a';
    map.floor=[slab(28,490,355,130),slab(405,438,105),slab(535,385,110),slab(670,438,100),slab(795,385,100),slab(940,430,232,190)];
    map.terminals=[{x:300,y:490},{x:585,y:385},{x:845,y:385}];map.exitY=430;
  }
  if(type==='key') {
    map.name='O poço dos sinos';map.tint='#716040';
    map.floor=[slab(28,490,290,130),slab(365,430,120),slab(550,370,120),slab(740,420,110),slab(940,360,232,260)];
    map.key={x:610,y:280};map.exitY=360;
    map.movers=[{...slab(805,390,95),id:'elevator',axis:'y',range:50,speed:.9,phase:0}];
  }
  if(type==='spring') {
    map.name='A travessia pendular';map.tint='#62502d';
    map.floor=[slab(28,490,414,130),slab(920,440,252,180)];map.exitY=440;
    map.movers=[{...slab(600,455,135),id:'ferry',axis:'x',range:220,speed:.65,phase:-Math.PI/2}];
  }
  if(type==='moon') {
    map.name='O observatório partido';map.tint='#244b69';
    map.floor=[slab(28,490,330,130),slab(545,395,110),slab(945,440,227,180)];map.exitY=440;
    map.movers=[{...slab(765,395,95),id:'orbit',axis:'y',range:40,speed:.8,phase:0}];
  }
  if(type==='double') {
    map.name='A escadaria impossível';map.tint='#5c476f';
    map.floor=[slab(28,490,330,130),slab(600,365,110),slab(1000,425,172,195)];map.exitY=425;
    map.movers=[{...slab(850,365,100),id:'step',axis:'y',range:30,speed:1.1,phase:0}];
  }
  if(type==='backtrack') {
    map.name='O corredor do pêndulo';map.tint='#3e5b59';
    map.floor=[slab(28,490,1144,130),slab(410,410,150),slab(690,390,150)];
    map.saws=[{x:600,y:330,r:21,axis:'y',range:135,speed:1.15,phase:-Math.PI/2}];
  }
  if(type==='hold') {
    map.name='O contato instável';map.tint='#28546a';
    map.floor=[slab(28,490,310,130),slab(825,490,347,130)];
    map.movers=[{...slab(420,452,115),id:'contact',axis:'x',range:200,speed:.7,phase:-Math.PI/2}];
  }
  if(type==='timer') {
    map.name='A sala dos dentes';map.tint='#743b46';
    map.floor=[slab(28,490,1144,130),slab(430,420,110),slab(745,420,100)];
    map.saws=[{x:680,y:465,r:19,axis:'x',range:80,speed:1.1,phase:Math.PI/2}];
  }
  if(type==='flee') {
    map.name='A galeria inquieta';map.tint='#673e68';
    map.floor=[slab(28,490,1144,130),slab(420,410,110),slab(690,410,110)];
    map.saws=[{x:600,y:470,r:19,axis:'x',range:110,speed:.8,phase:0}];
  }
  rooms.set(type,map);return map;
}
export function platformAt(m:Mover,time:number):Platform {
  return {...m,[m.axis]:m[m.axis]+Math.sin(time*m.speed+m.phase)*m.range};
}
export function sawAt(s:Saw,time:number) {return {...s,[s.axis]:s[s.axis]+Math.sin(time*s.speed+s.phase)*s.range};}
