import Phaser from 'phaser';
type Hero='bruno'|'miyuki';
/** Full-body vector puppet: no cropped atlas, feet are always drawn to the floor. */
export class HeroArt {
  private g:Phaser.GameObjects.Graphics;
  constructor(scene:Phaser.Scene){this.g=scene.add.graphics().setDepth(12)}
  destroy(){this.g.destroy()}
  draw(x:number,feet:number,hero:Hero,faceLeft:boolean,time:number,vx:number,air:boolean,attack:boolean,special:boolean,hit:boolean){
    const g=this.g;g.clear();g.setPosition(x,feet);g.setScale(faceLeft?-1:1,1);
    const walk=air?0:Math.min(1,Math.abs(vx)/210);
    const phase=time*.012*(Math.max(.35,walk));
    const step=Math.sin(phase)*walk;
    const lift=Math.max(0,Math.cos(phase))*walk*9;
    const punch=attack?1:0;
    const blue=hero==='bruno';
    const outline=0x111526,skin=blue?0xc88361:0xe7a17e,shade=blue?0x874a38:0xb46a58;
    const cloth=blue?0x812b3e:0xf3f0e7,clothDark=blue?0x4b1b31:0xc6c2bd;
    const trousers=blue?0x202a40:0x26365d,shoe=blue?0x171e2b:0xf5f4f2;
    const line=(a:number,b:number,c:number,d:number,color=outline,w=3)=>{g.lineStyle(w,color,1);g.lineBetween(a,b,c,d)};
    const ellipse=(x:number,y:number,w:number,h:number,c:number)=>{g.fillStyle(c);g.fillEllipse(x,y,w,h)};
    const rect=(x:number,y:number,w:number,h:number,c:number)=>{g.fillStyle(c);g.fillRoundedRect(x,y,w,h,3)};
    const poly=(pts:number[],c:number,stroke=outline)=>{g.fillStyle(c);g.lineStyle(2.4,stroke,1);g.fillPoints(Phaser.Geom.Polygon.Earcut?Array.from({length:pts.length/2},(_,i)=>new Phaser.Math.Vector2(pts[i*2],pts[i*2+1])):[],true);g.strokePoints(Array.from({length:pts.length/2},(_,i)=>new Phaser.Math.Vector2(pts[i*2],pts[i*2+1])),true,true)};
    // Drop shadow on the ground (character always drawn full-body).
    ellipse(0,1,49,9,0x090c17);
    const lSwing=step*13,rSwing=-step*13;
    const kneeL=-39+lSwing*.6,kneeR=-39+rSwing*.6;
    // Rear leg with boot, visible even during run.
    poly([-12,-66,-2,-66,6+kneeL*.13,-37,-3+lSwing,-12,-16+lSwing,-11,-21,-40],trousers);
    poly([-16+lSwing,-16,-3+lSwing,-16,4+lSwing,-4,1+lSwing,0,-23+lSwing,0],shoe);
    rect(-20+lSwing,-8,16,3,blue?0xd4d5d7:0x697a9c);
    // Front leg / shorts for Miyuki.
    poly([2,-67,16,-66,18+rSwing*.2,-39,14+rSwing,-11,1+rSwing,-12,-2,-42],trousers);
    if(!blue){rect(-13,-67,30,13,0x26365d);line(-9,-57,14,-57,0x121a32,2)}
    poly([1+rSwing,-14,15+rSwing,-14,22+rSwing,-5,21+rSwing,0,-4+rSwing,0],shoe);
    rect(0+rSwing,-7,17,3,blue?0xcbd0d7:0x778dc5);
    // Back arm.
    poly([-17,-105,-25,-100,-29-step*4,-77,-23-step*4,-57,-12,-62,-10,-93],blue?clothDark:skin);
    ellipse(-24-step*4,-57,12,12,skin);
    // Torso / hoodie or tee.
    poly([-20,-110,13,-111,25,-101,22,-69,15,-63,-17,-65,-24,-91],cloth);
    poly([-19,-110,-7,-114,6,-112,13,-105,-5,-98],blue?0x552136:0xdedbd4);
    if(blue){line(-4,-98,-3,-70,0x3b1527,2);line(2,-98,5,-90,0xc58c92,2);line(-11,-98,-10,-91,0xc58c92,2)}
    else {ellipse(10,-95,8,8,0xd94d68);line(6,-95,13,-95,0xffffff,1)}
    // Crossbody bag + strap.
    line(-14,-107,16,-78,outline,9);line(-14,-107,16,-78,0x313746,5);
    rect(1,-86,23,16,0x171c2b);rect(3,-83,18,3,0x4c5365);
    // Neck and face.
    rect(-6,-121,14,16,shade);
    ellipse(1,-136,30,34,outline);ellipse(1,-137,26,31,skin);
    ellipse(10,-135,5,8,shade);
    if(blue){
      // cap crown, brim, hair, brows and beard
      ellipse(-1,-150,33,16,0x101522);rect(-17,-152,34,7,0x111a29);
      poly([-12,-150,17,-149,27,-145,11,-142],0x101522);
      line(-8,-139,-1,-140,0x2b1a1c,2);line(7,-140,14,-139,0x2b1a1c,2);
      line(-4,-125,10,-124,0x452c28,3);line(-2,-122,7,-122,0x352a29,2);
    }else{
      // long hair, glasses and moving strands
      const hairWave=Math.sin(time*.007)*3;
      poly([-17,-145,-13,-156,8,-159,19,-150,24+hairWave,-117,17+hairWave,-88,10,-116,-15,-118,-23+hairWave,-91,-25,-124],0x1a1623);
      ellipse(1,-139,27,30,skin);
      line(-12,-139,0,-140,0x1a1520,3);line(3,-140,15,-139,0x1a1520,3);
      g.lineStyle(2.4,0x161622);g.strokeRoundedRect(-12,-144,13,10,3);g.strokeRoundedRect(3,-144,13,10,3);line(1,-140,3,-140,0x1a1623,2);
      line(-3,-127,8,-127,0x9e4857,2);
      line(-18,-121,-23+hairWave,-95,0x171522,5);
    }
    // Forward arm: elbow and fist extend during attack.
    const elbowX=punch?26:22,elbowY=punch?-93:-88,handX=punch?61:24,handY=punch?-97:-73;
    poly([15,-105,25,-101,elbowX+5,elbowY,elbowX-5,elbowY-5,9,-94],blue?cloth:skin);
    line(elbowX,elbowY,handX,handY,blue?skin:skin,11);
    ellipse(handX,handY,15,14,skin);
    ellipse(handX+4,handY-3,6,5,0xf5b597);
    // Clothing folds and specular edges.
    line(-18,-89,-12,-78,blue?0xa84855:0xffffff,2);
    line(16,-97,19,-89,blue?0xb94a61:0xffffff,2);
    if(hit){g.fillStyle(0xffffff,.4);g.fillRoundedRect(-26,-159,90,159,12)}
    if(special){g.lineStyle(3,blue?0x2abaff:0xff4cbb,.7);g.strokeEllipse(8,-83,91,125)}
  }
}
