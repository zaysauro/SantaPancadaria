import { decorateCity } from './cityDecor';
import { FoeArt } from './foeArt';
import { HeroArt } from './heroArt';
import Phaser from 'phaser';
const W=960,H=540,L=4100;
type Hero='bruno'|'miyuki';
class City extends Phaser.Scene {
 p!:Phaser.Physics.Arcade.Sprite; platforms!:Phaser.Physics.Arcade.StaticGroup; enemies!:Phaser.Physics.Arcade.Group; coins!:Phaser.Physics.Arcade.Group; boss!:Phaser.Physics.Arcade.Sprite; keys!:Record<string,Phaser.Input.Keyboard.Key>; cursors!:Phaser.Types.Input.Keyboard.CursorKeys; hud!:Phaser.GameObjects.Text;
 art!:HeroArt; foes!:FoeArt; shots!:Phaser.Physics.Arcade.Group; nextBossShot=0; checkpoint=false; hero:Hero='bruno'; hp=5; score=0; bossHp=10; inv=0; attackAt=0; dashAt=0; won=false; walkClock=0; lastGrounded=false; punchIndex=0; dashUntil=0; attackUntil=0;
 constructor(){super('City')}
 preload(){for(const h of ['bruno','miyuki']){this.load.image(h+'_fallback','/assets/'+h+'.svg');this.load.spritesheet(h+'_sheet','/assets/'+h+'_sheet.png',{frameWidth:64,frameHeight:72})}}
 create(){
  this.load.on('loaderror',(file:Phaser.Loader.File)=>console.warn('Asset indisponível:',file.key));
  this.cameras.main.setBackgroundColor('#0a1023');this.physics.world.setBounds(0,0,L,H);decorateCity(this,L,H);
  const sky=this.add.graphics().setScrollFactor(.15);for(let i=0;i<52;i++){const x=i*105,ht=135+i*67%165;sky.fillStyle(0x101b38);sky.fillRect(x,H-145-ht,92,ht);sky.fillStyle(0x3d7590,.5);for(let j=0;j<4;j++)sky.fillRect(x+12+j*19,H-115-ht,6,12)}
  const mid=this.add.graphics().setScrollFactor(.48);for(let i=0;i<34;i++){const x=i*132,ht=110+i*47%120;mid.fillStyle(i%2?0x24213d:0x18283d);mid.fillRect(x,H-95-ht,120,ht);mid.fillStyle(i%3?0xf93d92:0x1de0eb,.75);mid.fillRect(x+15,H-77-ht,75,5)}
  this.platforms=this.physics.add.staticGroup();
  const platform=(x:number,y:number,w:number)=>{const o=this.add.rectangle(x,y,w,24,0x28354a).setStrokeStyle(3,0x54b9d6);this.physics.add.existing(o,true);this.platforms.add(o)};
  platform(L/2,526,L);[[350,404,190],[730,360,190],[1090,415,220],[1490,345,200],[1900,390,230],[2290,350,200],[2700,405,200],[3130,360,230],[3550,405,180]].forEach(v=>platform(v[0],v[1],v[2]));
  this.coins=this.physics.add.group({allowGravity:false});for(let x=240;x<3700;x+=160){const c=this.add.circle(x,280+x*7%115,10,0xffdc64).setStrokeStyle(3,0xfff5c3);this.physics.add.existing(c);this.coins.add(c)}
  this.enemies=this.physics.add.group();for(let x=540;x<3500;x+=400){const e=this.add.rectangle(x,440,38,65,x%3?0xb95a68:0x8c65a6).setStrokeStyle(3,0x222039);this.physics.add.existing(e);(e.body as Phaser.Physics.Arcade.Body).setCollideWorldBounds(true).setVelocityX(x%2?60:-60);this.enemies.add(e)}
  this.p=this.physics.add.sprite(110,420,'bruno_sheet',0).setDisplaySize(112,126).setCollideWorldBounds(true);this.p.setSize(24,48).setOffset(20,21).setDragX(1200).setMaxVelocity(600,900);this.p.setOrigin(.5,.97);
  this.p.setVisible(false);this.art=new HeroArt(this);this.physics.add.collider(this.p,this.platforms);this.physics.add.collider(this.enemies,this.platforms);this.enemies.getChildren().forEach(e=>(e as Phaser.GameObjects.Rectangle).setVisible(false));
  this.physics.add.overlap(this.p,this.coins,(_p,c)=>{c.destroy();this.score+=10;this.hudUpdate()});
  this.physics.add.overlap(this.p,this.enemies,()=>this.hurt());
  this.boss=this.physics.add.sprite(3910,435,'bruno_fallback').setTint(0xf65d73).setDisplaySize(100,130).setCollideWorldBounds(true).setImmovable(true);
  this.boss.setVisible(false);this.foes=new FoeArt(this);this.physics.add.collider(this.boss,this.platforms);this.physics.add.overlap(this.p,this.boss,()=>this.hurt());
  this.shots=this.physics.add.group({allowGravity:false});this.physics.add.overlap(this.p,this.shots,(_p,o)=>{o.destroy();this.hurt()});
  this.cameras.main.setBounds(0,0,L,H).startFollow(this.p,true,.12,.1).setZoom(1.28);this.cameras.main.setFollowOffset(0,75);
  this.cursors=this.input.keyboard!.createCursorKeys();this.keys=this.input.keyboard!.addKeys('A,D,J,K,SHIFT,T,R') as Record<string,Phaser.Input.Keyboard.Key>;
  this.hud=this.add.text(18,14,'',{fontFamily:'monospace',fontSize:'19px',color:'#ffffff',stroke:'#090a18',strokeThickness:5}).setScrollFactor(0).setDepth(20);this.hudUpdate();
  this.add.text(3650,210,'CHEFE DA CIDADE',{fontFamily:'monospace',fontSize:'22px',color:'#ff7b9c'});
  this.input.keyboard!.on('keydown-T',()=>{this.hero=this.hero==='bruno'?'miyuki':'bruno';this.p.setTexture(this.hero+'_sheet',0);this.hudUpdate()});
  this.input.keyboard!.on('keydown-R',()=>this.scene.restart());
  this.input.on('pointerdown',()=>{if(this.hp<=0||this.won)this.scene.restart()});
  this.events.once(Phaser.Scenes.Events.SHUTDOWN,()=>{this.art.destroy();this.foes.destroy()});
 }
 hudUpdate(){this.hud?.setText(this.hero.toUpperCase()+'  VIDA '+ '♥'.repeat(Math.max(0,this.hp))+'   MOEDAS '+this.score+'   CHEFE '+Math.max(0,this.bossHp)+'/10')}
 hurt(){if(this.time.now<this.inv||this.won)return;this.inv=this.time.now+1000;this.hp--;this.p.setTint(0xff6688);this.time.delayedCall(250,()=>this.p?.clearTint());this.p.setVelocityY(-280);this.hudUpdate();if(this.hp<=0){this.physics.pause();this.add.text(W/2,H/2,'FIM DE JOGO\nToque na tela ou pressione R',{fontSize:'30px',align:'center',color:'#ff94a5'}).setOrigin(.5).setScrollFactor(0)}}
 attack(special:boolean){if(this.time.now-this.attackAt<(special?1000:220))return;this.attackAt=this.time.now;this.attackUntil=this.time.now+(special?360:250);this.p.setTexture(this.hero+'_sheet',special?6:4);this.p.setFrame(special?6:4);this.p.setVelocityX(this.p.body instanceof Phaser.Physics.Arcade.Body?this.p.body.velocity.x*.35:0);this.tweens.add({targets:this.p,scaleX:this.p.scaleX*1.07,duration:85,yoyo:true,ease:'Sine.Out'});
  const dir=this.p.flipX?-1:1,range=special?190:90,col=this.hero==='bruno'?0x28caff:0xff4db0;
  const reach=special?104:54;const slash=this.add.graphics().setDepth(12);slash.lineStyle(special?8:5,col,.92);slash.beginPath();slash.arc(this.p.x+dir*reach,this.p.y-18,special?62:34,dir===1?-.95:Math.PI-.95,dir===1?1.1:Math.PI+1.1,false);slash.strokePath();slash.lineStyle(2,0xffffff,.8);slash.strokeCircle(this.p.x+dir*reach,this.p.y-18,special?18:9);this.tweens.add({targets:slash,alpha:0,scaleX:1.22,scaleY:1.1,duration:special?260:150,onComplete:()=>slash.destroy()});if(!special){this.p.setFrame(5);this.time.delayedCall(100,()=>{if(this.p.active&&this.time.now<this.attackUntil)this.p.setFrame(6)})}
  this.enemies.getChildren().forEach(o=>{const e=o as Phaser.GameObjects.Rectangle;if(Math.abs(e.x-this.p.x)<range&&Math.abs(e.y-this.p.y)<95&&Math.sign(e.x-this.p.x)===dir){e.destroy();this.score+=25}});
  if(this.boss.active&&Math.abs(this.boss.x-this.p.x)<range+30&&Math.abs(this.boss.y-this.p.y)<130){this.bossHp-=special?2:1;this.boss.setTintFill(0xffffff);this.time.delayedCall(120,()=>this.boss?.active&&this.boss.setTint(0xf65d73));if(this.bossHp<=0){this.boss.destroy();this.won=true;this.add.text(W/2,H/2,'FASE 1 CONCLUÍDA!\nToque para jogar novamente',{fontSize:'32px',align:'center',color:'#ffe18c'}).setOrigin(.5).setScrollFactor(0)}}this.hudUpdate()
 }
 update(time:number,delta:number){
  if(!this.p?.active)return;
  const bodyForArt=this.p.body as Phaser.Physics.Arcade.Body;
  this.art.draw(this.p.x,bodyForArt.bottom,this.hero,this.p.flipX,time,bodyForArt.velocity.x,!bodyForArt.blocked.down,time<this.attackUntil,time<this.attackUntil&&this.attackUntil-time>260,time<this.inv);this.foes.draw(this.enemies,this.boss,this.bossHp,time);
  if(!this.checkpoint&&this.p.x>2070){this.checkpoint=true;this.hp=Math.min(5,this.hp+2);this.hudUpdate();this.add.text(2110,280,'CHECKPOINT  +2 VIDA',{fontFamily:'monospace',fontSize:'21px',color:'#8bffe2'}).setDepth(25)}
  if(this.boss.active&&this.p.x>3300&&time>this.nextBossShot){
   this.nextBossShot=time+(this.bossHp<=5?950:1450);
   const shot=this.add.circle(this.boss.x-45,this.boss.y-55,12,this.bossHp<=5?0xff456d:0xffc354).setStrokeStyle(3,0xffffff).setDepth(13);
   this.physics.add.existing(shot);const b=shot.body as Phaser.Physics.Arcade.Body;b.setAllowGravity(false).setCircle(12);b.setVelocityX(this.p.x<this.boss.x?-260:260);b.setVelocityY(Phaser.Math.Clamp((this.p.y-shot.y)*1.1,-130,130));this.shots.add(shot);
   this.time.delayedCall(4000,()=>{if(shot.active)shot.destroy()});
  }
  if(this.hp<=0||this.won)return;
  const body=this.p.body as Phaser.Physics.Arcade.Body;
  const t=(window as any).santaTouch;
  const left=this.cursors.left.isDown||this.keys.A.isDown||!!t?.left;
  const right=this.cursors.right.isDown||this.keys.D.isDown||!!t?.right;
  const direction=(right?1:0)-(left?1:0);
  const grounded=body.blocked.down;
  const attacking=time<this.attackUntil;
  const maxSpeed=this.hero==='miyuki'?295:265;
  // Acceleration, inertia and friction: no instant speed changes.
  if(direction&&!attacking){
   body.setAccelerationX(direction*(grounded?1950:1180));
   body.setDragX(grounded?1600:350);
   this.p.setFlipX(direction<0);
  }else{
   body.setAccelerationX(0);
   body.setDragX(grounded?2100:420);
  }
  body.setMaxVelocityX(time<this.dashUntil?580:maxSpeed);
  if((Phaser.Input.Keyboard.JustDown(this.cursors.space)||Phaser.Input.Keyboard.JustDown(this.cursors.up)||consumeTouch('jump'))&&grounded){
   body.setVelocityY(this.hero==='miyuki'?-575:-535);
   this.walkClock=0;
  }
  const dashPressed=Phaser.Input.Keyboard.JustDown(this.keys.SHIFT)||consumeTouch('dash');
  if(dashPressed&&time-this.dashAt>850){
   this.dashAt=time;this.dashUntil=time+155;
   body.setVelocityX((this.p.flipX?-1:1)*550);
   body.setAccelerationX(0);
  }
  if(Phaser.Input.Keyboard.JustDown(this.keys.J)||consumeTouch('attack'))this.attack(false);
  if(Phaser.Input.Keyboard.JustDown(this.keys.K)||consumeTouch('special'))this.attack(true);
  if(consumeTouch('switch')){
   this.hero=this.hero==='bruno'?'miyuki':'bruno';
   this.p.setTexture(this.hero+'_sheet',0);this.walkClock=0;this.hudUpdate();
  }
  // Maintain grounded foot position, use frames in a predictable cycle.
  if(!attacking){
   const speed=Math.abs(body.velocity.x);
   let frame=0;
   if(!grounded){frame=body.velocity.y<0?3:4}
   else if(speed>24){
    this.walkClock+=delta*Math.max(.7,Math.min(1.8,speed/210));
    frame=[0,1,2,1][Math.floor(this.walkClock/125)%4];
    if(speed>maxSpeed*.95)frame=[1,2,1,2][Math.floor(this.walkClock/95)%4];
   }else this.walkClock=0;
   if(this.p.texture.key!==this.hero+'_sheet')this.p.setTexture(this.hero+'_sheet',frame);
   else this.p.setFrame(frame);
   // Small breathing and weight shift. Do not change the collision body.
   const breathe=grounded&&speed<24?Math.sin(time*.004)*.012:0;
   this.p.setScale(1.75*(1+breathe),1.75*(1-breathe));
   this.p.setAngle(grounded?Phaser.Math.Clamp(body.velocity.x/100,-2.3,2.3):0);
  }
  this.enemies.getChildren().forEach(o=>{
   const e=o as Phaser.GameObjects.Rectangle,b=e.body as Phaser.Physics.Arcade.Body;
   if(b.blocked.left)b.setVelocityX(60);
   if(b.blocked.right)b.setVelocityX(-60);
   if(Math.abs(e.x-this.p.x)<180)b.setVelocityX(e.x>this.p.x?-75:75);
  });
 }
}
function consumeTouch(key:string){const t=(window as any).santaTouch;if(!t?.[key])return false;t[key]=false;return true}
new Phaser.Game({type:Phaser.AUTO,parent:'game',width:W,height:H,backgroundColor:'#080d1d',pixelArt:false,render:{antialias:true,antialiasGL:true,roundPixels:false},physics:{default:'arcade',arcade:{gravity:{x:0,y:1200},debug:false}},scene:[City],scale:{mode:Phaser.Scale.FIT,autoCenter:Phaser.Scale.CENTER_BOTH}});
