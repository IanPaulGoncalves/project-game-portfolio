export type Save = { campaignVersion: number; unlocked: number; current: number; deaths: number; redChoices: number; completed: boolean; sound: boolean; music: boolean; volume: number; best: number | null };
const defaults: Save = { campaignVersion: 2, unlocked: 0, current: 0, deaths: 0, redChoices: 0, completed: false, sound: true, music:true, volume:.45, best: null };
export function restoreSave(raw: string | null, total: number): Save {
  try {
    const s=JSON.parse(raw||'null');
    if(!s||typeof s!=='object')return {...defaults};
    const index=(v:unknown)=>typeof v==='number'&&Number.isFinite(v)?Math.max(0,Math.min(total-1,Math.floor(v))):0;
    const count=(v:unknown)=>typeof v==='number'&&Number.isFinite(v)?Math.max(0,Math.floor(v)):0;
    const legacyFinished=s.completed===true&&s.campaignVersion!==2;
    const unlocked=legacyFinished?Math.min(total-1,Math.max(7,index(s.unlocked))):index(s.unlocked);
    return { campaignVersion:2,unlocked,current:legacyFinished?Math.min(7,total-1):Math.min(unlocked,index(s.current)),deaths:count(s.deaths),redChoices:count(s.redChoices),completed:!legacyFinished&&s.completed===true,sound:s.sound!==false,music:s.music!==false,volume:typeof s.volume==='number'&&Number.isFinite(s.volume)?Math.max(0,Math.min(1,s.volume)):.45,best:!legacyFinished&&typeof s.best==='number'&&Number.isFinite(s.best)&&s.best>=0?s.best:null };
  }catch{return {...defaults};}
}
