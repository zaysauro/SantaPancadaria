import Phaser from 'phaser';
/** Layered city atmosphere for Stage 1: animated neon, traffic, rain and landmarks. */
export function decorateCity(scene:Phaser.Scene,length:number,height:number){
 const back=scene.add.graphics().setDepth(-10).setScrollFactor(.2);
 back.fillStyle(0x080e21);back.fillRect(0,0,length,height);
 back.fillStyle(0x253355,.65);
 for(let i=0;i<75;i++){
  const x=i*82+((i*37)%40),h=95+(i*67)%245;
  back.fillRect(x,height-130-h,74,h);
  back.fillStyle(i%4===0?0x3e6186:0x29415f,.5);
  for(let j=0;j<5;j++)for(let k=0;k<3;k++)if((i+j+k)%3!==0)back.fillRect(x+10+k*19,height-117-h+j*30,7,11);
  back.fillStyle(0x253355,.65);
 }
 const street=scene.add.graphics().setDepth(-2);
 street.lineStyle(3,0x415875,.7);
 for(let i=0;i<length;i+=190){
  street.lineBetween(i,508,i+98,508);
  street.fillStyle(0x14283a,.65);street.fillRect(i+20,505,62,4);
 }
 for(let i=0;i<22;i++){
  const x=145+i*185;
  const post=scene.add.graphics().setDepth(-1);
  post.lineStyle(4,0x53637a);post.lineBetween(x,520,x,320);
  post.lineStyle(3,0x53637a);post.lineBetween(x,320,x+37,320);
  post.fillStyle(0xfad779);post.fillEllipse(x+37,325,17,10);
  const glow=scene.add.circle(x+37,325,38,0xffce66,.065).setBlendMode(Phaser.BlendModes.ADD).setDepth(-1);
  scene.tweens.add({targets:glow,alpha:{from:.18,to:.7},scale:{from:.8,to:1.15},duration:1400+(i*73)%800,yoyo:true,repeat:-1});
 }
 const signs=['NEON','ARCADE','24H','TOKYO','CITY','RAMEN','METRO','BOSS'];
 for(let i=0;i<12;i++){
  const x=340+i*325,y=185+(i*41)%100;
  const c=i%2?0xff4e9c:0x35d7ef;
  const box=scene.add.rectangle(x,y,120,48,0x091526,.9).setStrokeStyle(3,c,.8).setDepth(-1);
  const label=scene.add.text(x,y,signs[i%signs.length],{fontFamily:'monospace',fontSize:'20px',fontStyle:'bold',color:i%2?'#ff70bb':'#6de9ff'}).setOrigin(.5).setDepth(-1);
  scene.tweens.add({targets:[box,label],alpha:{from:.8,to:1},duration:500+i*37,yoyo:true,repeat:-1});
 }
 // Foreground animated rain is intentionally subtle, and independent of camera.
 const drops:Phaser.GameObjects.Rectangle[]=[];
 for(let i=0;i<42;i++){
  const x=(i*131)%length,y=(i*67)%height;
  const d=scene.add.rectangle(x,y,1,12,0x83b5ff,.12).setDepth(18).setAngle(16);
  drops.push(d);
  scene.tweens.add({targets:d,y:height+60,x:x+110,duration:1700+(i*29)%900,repeat:-1,onRepeat:()=>{d.y=-20;d.x=x}});
 }
 const car=scene.add.container(-180,465).setDepth(-1);
 const cg=scene.add.graphics();
 cg.fillStyle(0x132d47);cg.fillRoundedRect(-90,-26,180,37,8);
 cg.fillStyle(0x367caa);cg.fillRoundedRect(-50,-47,96,29,9);
 cg.fillStyle(0xfde7a8);cg.fillRect(79,-14,9,9);
 cg.fillStyle(0xf65a83);cg.fillRect(-90,-14,9,9);
 cg.fillStyle(0x070b12);cg.fillCircle(-48,12,18);cg.fillCircle(49,12,18);
 cg.fillStyle(0x98b4c5);cg.fillCircle(-48,12,7);cg.fillCircle(49,12,7);
 car.add(cg);
 scene.tweens.add({targets:car,x:length+200,duration:23000,repeat:-1,repeatDelay:7000});
 return {drops,car};
}
