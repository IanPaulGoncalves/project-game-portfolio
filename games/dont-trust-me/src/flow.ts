// Advances on game time rather than a timeout, so pause, restart and room selection cannot race.
export class RoomTransition {
  next:number|null=null;
  remaining=0;
  begin(level:number,last:number){this.next=level<last?level+1:null;this.remaining=this.next===null?0:1.1;}
  cancel(){this.next=null;this.remaining=0;}
  tick(dt:number,paused:boolean){
    if(this.next===null||paused)return null;
    this.remaining-=dt;
    if(this.remaining>0)return null;
    const next=this.next;this.cancel();return next;
  }
}
