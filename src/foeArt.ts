import Phaser from 'phaser';
export class FoeArt {
 private g:Phaser.GameObjects.Graphics;
 constructor(scene:Phaser.Scene){this.g=scene.add.graphics().setDepth(10)}
 draw(enemies:Phaser.Physics.Arcade.Group,boss:Phaser.Physics.Arcade.Sprite,bossHp:number,time:number){
  const g=this.g;g.clear();
  enemies.getChildren().forEach((o,i)=>{
   const e=o as Phaser.GameObjects.Rectangle;if(!e.active)return;
   const b=e.body as Phaser.Physics.Arcade.Body,x=e.x,y=b.bottom,step=Math.sin(time*.009+i)*3;
   g.fillStyle(0x090b15,.6);g.fillEllipse(x,y,36,7);
   g.lineStyle(8,0x151b2d);g.lineBetween(x-7,y-27,x-10+step,y-4);g.lineBetween(x+8,y-27,x+11-step,y-4);
   g.lineStyle(4,0x7d8296);g.lineBetween(x-14+step,y-3,x-4+step,y-3);g.lineBetween(x+4-step,y-3,x+17-step,y-3);
   g.fillStyle(i%2?0x9c4e72:0x9c704a);g.fillRoundedRect(x-18,y-67,36,39,7);
   g.fillStyle(0x272238);g.fillRoundedRect(x-12,y-83,24,21,7);
   g.fillStyle(0xe3a781);g.fillEllipse(x,y-72,23,21);
   g.fillStyle(0x171421);g.fillRoundedRect(x-14,y-86,29,8,2);
   g.lineStyle(7,0x8e4563);g.lineBetween(x-16,y-58,x-23,y-35+step);g.lineBetween(x+16,y-58,x+23,y-34-step);
   g.fillStyle(0xffc77b);g.fillCircle(x+5,y-74,2);
  });
  if(!boss.active)return;
  const b=boss.body as Phaser.Physics.Arcade.Body,x=boss.x,y=b.bottom,breath=Math.sin(time*.004)*3;
  g.fillStyle(0x080b16,.8);g.fillEllipse(x,y,115,15);
  g.lineStyle(21,0x342b40);g.lineBetween(x-21,y-64,x-28,y-5);g.lineBetween(x+22,y-64,x+30,y-5);
  g.lineStyle(9,0x8995a7);g.lineBetween(x-43,y-5,x-10,y-5);g.lineBetween(x+14,y-5,x+46,y-5);
  g.fillStyle(0x812d46);g.fillRoundedRect(x-43,y-142+breath,86,84,18);
  g.fillStyle(0xb85161);g.fillRoundedRect(x-34,y-138+breath,65,12,5);
  g.lineStyle(23,0x92465a);g.lineBetween(x-40,y-121,x-60,y-73);g.lineBetween(x+40,y-121,x+59,y-74);
  g.fillStyle(0xd4a17e);g.fillCircle(x-60,y-70,14);g.fillCircle(x+59,y-70,14);
  g.fillStyle(0xc58b6c);g.fillEllipse(x,y-160+breath,56,58);
  g.fillStyle(0x1c1724);g.fillRoundedRect(x-31,y-189+breath,64,14,4);
  g.fillStyle(0xffcf5a);g.fillRoundedRect(x-25,y-163+breath,18,6,2);g.fillRoundedRect(x+8,y-163+breath,18,6,2);
  g.fillStyle(0x111423);g.fillRoundedRect(x-45,y-209,90,9,4);
  g.fillStyle(0xff4b6f);g.fillRoundedRect(x-43,y-209,Math.max(0,86*bossHp/10),9,4);
 }
 destroy(){this.g.destroy()}
}
