(() => {
  'use strict';
  Element.prototype.addClass=function(c){this.classList.add(c);return this};
  Element.prototype.removeClass=function(c){this.classList.remove(c);return this};
  const $ = s => s.includes(',') ? {addClass:c=>document.querySelectorAll(s).forEach(e=>e.classList.add(c)),removeClass:c=>document.querySelectorAll(s).forEach(e=>e.classList.remove(c))} : document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
  const hide=s=> $$(s).forEach(e=>e.classList.add('hidden')), show=s=> $$(s).forEach(e=>e.classList.remove('hidden'));
  const canvas=$('#game'), ctx=canvas.getContext('2d');
  ctx.imageSmoothingEnabled=false;
  const W=960,H=540, ground=458;
  const chars=['程潜','严争鸣','李筠','韩木椿','韩渊','韩潭（水坑）','童如','唐轸','唐晚秋','周涵正'];
  const img={}, keys={left:false,right:false,jump:false,attack:false,spell:false};
  let state='loading', level=0, camera=0, last=0, shake=0, particles=[], slashes=[], enemies=[], pickups=[], dialogQueue=[], dialogCallback=null, time=0, kills=0, got=0, musicOn=true, musicTrack='calm';
  const audio={calm:new Audio('assets/audio/fuyou.mp3'),battle:new Audio('assets/audio/battle.mp3')};
  Object.values(audio).forEach(a=>{a.loop=true;a.volume=.34});
  const player={x:90,y:ground-92,w:56,h:92,vx:0,vy:0,dir:1,hp:100,mp:100,onGround:false,attackCD:0,spellCD:0,inv:0,anim:0,checkpoint:90};
  const save=()=>localStorage.setItem('liuyao-save',JSON.stringify({unlocked:Math.max(level+1,+localStorage.getItem('liuyao-unlocked')||1),level,hp:player.hp}));
  const saved=()=>{try{return JSON.parse(localStorage.getItem('liuyao-save'))}catch{return null}};

  const levels=[
    {title:'一 · 山门初见',sub:'随木椿真人入扶摇山',bg:0,len:2400,goal:'收集 3 枚松子糖，抵达经楼',music:'calm',npc:'韩木椿',boss:null,
      intro:[['韩木椿','我派名叫扶摇。无形无束，可周旋于风。'],['程潜','听着不像正经门派……不过，既然来了。']],end:[['严争鸣','你就是师父捡回来的小铜钱？勉强留下吧。'],['程潜','大师兄，多有叨扰。']],collect:3},
    {title:'二 · 经楼问心',sub:'穿过群妖幻境，守住扶摇木剑',bg:2,len:2700,goal:'击破 8 个心魔影，保护木剑',music:'battle',npc:'严争鸣',boss:'经楼心魔',
      intro:[['严争鸣','扶摇派的剑，不退。你跟紧我。'],['李筠','我在后面布阵，漏过去的交给我。']],end:[['严争鸣','剑拿稳。你若丢了，我可不替你捡。'],['程潜','是，掌门师兄。']],kills:8},
    {title:'三 · 青龙惊潮',sub:'青龙岛群魔来袭，师门四散',bg:1,len:3000,goal:'点亮 4 枚护岛符，击败北冥妖',music:'battle',npc:'李筠',boss:'北冥妖王',
      intro:[['李筠','岛上禁制被破了！我把符阵位置标给你。'],['程潜','护住师弟师妹，其他的以后再说。']],end:[['韩潭（水坑）','小师兄！我们还会再回扶摇山吗？'],['程潜','会。只要人还在，山门就在。']],collect:4},
    {title:'四 · 忘忧寻剑',sub:'穿过亡魂之谷，寻回童如剑意',bg:5,len:2800,goal:'跟随魂灯，找齐 5 段剑意',music:'calm',npc:'童如',boss:'忘忧执念',
      intro:[['童如','你一生最快乐是什么时候？可曾后悔走上这条路？'],['程潜','路是我自己走的。我来寻一把能救他的剑。']],end:[['童如','剑意不在铁石，在传承，也在人心。去吧。'],['程潜','多谢前辈。']],collect:5},
    {title:'五 · 重返扶摇',sub:'上穷碧落下黄泉，同归山门',bg:7,len:3300,goal:'斩断困龙锁，唤醒严争鸣',music:'battle',npc:'韩潭（水坑）',boss:'天衍困龙',
      intro:[['韩潭（水坑）','大师兄的心魔印又深了，小师兄，你一定要回来！'],['程潜','百日之内。我不见棺材不落泪。']],end:[['严争鸣','程潜，你还知道回来？'],['程潜','掌门师兄，扶摇派弟子程潜，归山。'],['李筠','人齐了。山门虽小，这回谁也别走了。']]}
  ];
  const bgFor=n=>img['bg'+(n+1)], char=n=>img[n];
  function preload(){
    const list=[];
    for(let i=1;i<=8;i++)list.push(['bg'+i,`assets/bg/bg${i}.jpg`]);
    chars.forEach(n=>list.push([n,`assets/char/${n}.png`]));
    let done=0; list.forEach(([k,src])=>{const im=new Image(); im.onload=im.onerror=()=>{done++;$('#loadText').textContent=`正在聚拢天地灵气… ${Math.round(done/list.length*100)}%`;if(done===list.length)ready()};im.src=src;img[k]=im});
  }
  function ready(){state='menu';hide('#loading');show('#menu');$('#continueBtn').style.display=saved()?'block':'none';renderChapters();requestAnimationFrame(loop);if('serviceWorker'in navigator)navigator.serviceWorker.register('./sw.js').catch(()=>{});}
  function switchMusic(type){musicTrack=type;Object.entries(audio).forEach(([k,a])=>{if(k!==type){a.pause();a.currentTime=0}});if(musicOn)audio[type].play().catch(()=>{});}
  function startLevel(n){
    level=n; const l=levels[n]; state='dialog'; camera=0;time=0;kills=0;got=0;particles=[];slashes=[];
    Object.assign(player,{x:90,y:ground-92,vx:0,vy:0,dir:1,hp:100,mp:100,attackCD:0,spellCD:0,inv:0,checkpoint:90});
    enemies=[];pickups=[];
    const count=l.kills||7; for(let i=0;i<count;i++) enemies.push(makeEnemy(520+i*((l.len-800)/Math.max(1,count-1)),i%3));
    if(l.boss) enemies.push(makeBoss(l.len-360,l.boss));
    const cc=l.collect||3;for(let i=0;i<cc;i++)pickups.push({x:430+i*((l.len-750)/Math.max(1,cc-1)),y:ground-80-(i%2)*80,taken:false,phase:i});
    hide('#menu,#chapters,#result,#pause');show('#hud,#touch');$('#quest').textContent=l.goal;switchMusic(l.music);showDialog(l.intro,()=>{state='playing'});toast(l.title+' · '+l.sub);save();
  }
  function makeEnemy(x,type){return{x,y:ground-55,w:46,h:55,vx:type===2?-1.2:0,hp:type===1?55:35,max:type===1?55:35,type,dead:false,hit:0,phase:Math.random()*6};}
  function makeBoss(x,name){return{x,y:ground-112,w:94,h:112,vx:0,hp:260,max:260,type:9,name,dead:false,hit:0,phase:0};}
  function showDialog(lines,cb){dialogQueue=[...lines];dialogCallback=cb;state='dialog';show('#dialog');nextDialog();}
  function nextDialog(){if(!dialogQueue.length){hide('#dialog');const cb=dialogCallback;dialogCallback=null;if(cb)cb();return}const [who,text]=dialogQueue.shift();$('#speaker').textContent=who;$('#dialogText').textContent=text;$('#portrait').src=`assets/char/${who}.png`;}
  function attack(){if(state!=='playing'||player.attackCD>0)return;player.attackCD=20;slashes.push({x:player.x+(player.dir>0?42:-54),y:player.y+20,life:9,dir:player.dir});hitArea(player.x+(player.dir>0?30:-70),player.y,95,95,28);burst(player.x+player.dir*55,player.y+35,'#d9e9de',8);}
  function spell(){if(state!=='playing'||player.spellCD>0||player.mp<28)return;player.spellCD=70;player.mp-=28;shake=8;hitArea(player.x-150,player.y-90,350,220,52);for(let i=0;i<35;i++)burst(player.x+(Math.random()-.5)*260,player.y+(Math.random()-.5)*150,'#7ce3df',1);}
  function hitArea(x,y,w,h,dmg){enemies.forEach(e=>{if(!e.dead&&overlap({x,y,w,h},e)){e.hp-=dmg;e.hit=8;e.vx=player.dir*4;burst(e.x+e.w/2,e.y+e.h/2,'#d87156',10);if(e.hp<=0){e.dead=true;kills++;player.mp=Math.min(100,player.mp+16);burst(e.x,e.y,'#f1c975',24)}}});}
  const overlap=(a,b)=>a.x<b.x+b.w&&a.x+a.w>b.x&&a.y<b.y+b.h&&a.y+a.h>b.y;
  function burst(x,y,color,n){for(let i=0;i<n;i++)particles.push({x,y,vx:(Math.random()-.5)*7,vy:(Math.random()-.8)*7,life:20+Math.random()*25,color,size:2+Math.random()*4});}
  function update(dt){
    if(state!=='playing')return; time+=dt;player.anim+=dt;player.attackCD=Math.max(0,player.attackCD-dt*60);player.spellCD=Math.max(0,player.spellCD-dt*60);player.inv=Math.max(0,player.inv-dt*60);player.mp=Math.min(100,player.mp+dt*4);
    player.vx+=(keys.right-keys.left)*1.15;player.vx*=.82;player.vx=Math.max(-6,Math.min(6,player.vx));if((keys.jump)&&player.onGround){player.vy=-13;player.onGround=false;keys.jump=false}
    player.vy+=.72;player.x+=player.vx;player.y+=player.vy;if(player.y+player.h>=ground){player.y=ground-player.h;player.vy=0;player.onGround=true}player.x=Math.max(0,Math.min(levels[level].len-player.w,player.x));
    if(keys.attack){attack();keys.attack=false}if(keys.spell){spell();keys.spell=false}
    enemies.forEach(e=>{if(e.dead)return;e.phase+=dt;const dx=player.x-e.x;if(Math.abs(dx)<330){e.vx+=Math.sign(dx)*(e.type===9?.12:.075);e.vx=Math.max(e.type===9?-2.5:-1.8,Math.min(e.type===9?2.5:1.8,e.vx))}else e.vx*=.9;e.x+=e.vx;e.hit=Math.max(0,e.hit-dt*60);if(overlap(player,e)&&player.inv<=0){player.hp-=e.type===9?22:12;player.inv=65;player.vx=-Math.sign(dx)*8;player.vy=-6;shake=12;burst(player.x,player.y,'#d34e45',16);if(player.hp<=0)fail()}});
    pickups.forEach(p=>{p.phase+=dt;if(!p.taken&&Math.hypot(player.x-p.x,player.y-p.y)<75){p.taken=true;got++;player.hp=Math.min(100,player.hp+12);toast(level===0?'获得「松子糖」':level===2?'护岛符已点亮':'寻得一段剑意');burst(p.x,p.y,'#f3d778',25)}});
    particles.forEach(p=>{p.x+=p.vx;p.y+=p.vy;p.vy+=.18;p.life-=dt*60});particles=particles.filter(p=>p.life>0);slashes.forEach(s=>s.life-=dt*60);slashes=slashes.filter(s=>s.life>0);
    camera+=(Math.max(0,Math.min(levels[level].len-W,player.x-W*.36))-camera)*.08;
    const boss=enemies.find(e=>e.type===9), allRegular=enemies.filter(e=>e.type!==9).every(e=>e.dead), collected=pickups.every(p=>p.taken);
    if(player.x>levels[level].len-170&&allRegular&&collected&&(!boss||boss.dead))complete();
    $('#hpBar').style.width=player.hp+'%';$('#mpBar').style.width=player.mp+'%';
  }
  function fail(){state='result';switchMusic('calm');$('#hud,#touch').addClass('hidden');$('#result').removeClass('hidden');$('#resultEyebrow').textContent='道阻且长';$('#resultTitle').textContent='此行未竟';$('#resultText').textContent='霜刃虽寒，心火未灭。整顿气息，再走一遍。';$('#resultStats').textContent=`行进 ${Math.round(player.x)} 步 · 击破 ${kills}`;$('#nextBtn').textContent='重整旗鼓';$('#nextBtn').onclick=()=>startLevel(level);}
  function complete(){state='dialog';showDialog(levels[level].end,()=>{state='result';localStorage.setItem('liuyao-unlocked',Math.max(level+2,+localStorage.getItem('liuyao-unlocked')||1));save();$('#hud,#touch').addClass('hidden');$('#result').removeClass('hidden');$('#resultEyebrow').textContent='关卡完成';$('#resultTitle').textContent=levels[level].title;$('#resultText').textContent=level===levels.length-1?'山门重立，故人同归。扶摇一脉，从来不在一山一石。':'这一程已走完，前方还有故人与风雨。';$('#resultStats').textContent=`用时 ${Math.floor(time/60)}:${String(Math.floor(time%60)).padStart(2,'0')} · 击破 ${kills} · 收集 ${got}`;$('#nextBtn').textContent=level===levels.length-1?'再看人间':'进入下一关';$('#nextBtn').onclick=()=>level===levels.length-1?home():startLevel(level+1);renderChapters();});}
  function draw(){
    ctx.save();if(shake){ctx.translate((Math.random()-.5)*shake,(Math.random()-.5)*shake);shake*=.86;if(shake<.4)shake=0}const l=levels[level]||levels[0],bg=bgFor(l.bg);
    if(bg.complete){const drift=(camera*.12)%W;ctx.drawImage(bg,-drift,0,W,H);ctx.drawImage(bg,W-drift,0,W,H)}else{ctx.fillStyle='#142b30';ctx.fillRect(0,0,W,H)}
    const grad=ctx.createLinearGradient(0,200,0,H);grad.addColorStop(0,'transparent');grad.addColorStop(1,'rgba(4,10,12,.88)');ctx.fillStyle=grad;ctx.fillRect(0,0,W,H);
    ctx.save();ctx.translate(-camera,0);drawWorld(l);ctx.restore();ctx.restore();
  }
  function drawWorld(l){
    ctx.fillStyle='#172b28';ctx.fillRect(camera,ground,l.len+W,100);ctx.fillStyle='#4e604a';for(let x=0;x<l.len;x+=32){ctx.fillRect(x,ground,30,5);ctx.fillStyle=x%64?'#39463a':'#687357'}
    pickups.forEach(p=>{if(p.taken)return;const y=p.y+Math.sin(p.phase*3)*8;ctx.save();ctx.translate(p.x,y);ctx.rotate(p.phase);ctx.fillStyle='#f4d16e';ctx.fillRect(-9,-9,18,18);ctx.fillStyle='#fff0a8';ctx.fillRect(-3,-14,6,28);ctx.fillRect(-14,-3,28,6);ctx.restore()});
    enemies.forEach(e=>{if(e.dead)return;ctx.save();if(e.hit)ctx.globalAlpha=.45;const bob=Math.sin(e.phase*4)*3;ctx.translate(e.x,e.y+bob);if(e.type===9){ctx.fillStyle='#1a0d21cc';ctx.fillRect(0,8,e.w,e.h-8);ctx.fillStyle='#b34648';ctx.fillRect(17,25,14,7);ctx.fillRect(60,25,14,7);ctx.strokeStyle='#d59a53';ctx.lineWidth=4;ctx.strokeRect(-5,0,e.w+10,e.h);ctx.fillStyle='#07090d';ctx.fillRect(8,-16,e.w-16,24)}else{ctx.fillStyle=e.type===1?'#573347cc':e.type===2?'#243f55dd':'#15292edd';ctx.fillRect(5,10,e.w-10,e.h-10);ctx.fillStyle='#d05248';ctx.fillRect(10,20,7,5);ctx.fillRect(e.w-17,20,7,5);ctx.fillStyle='#0b1114';ctx.fillRect(0,0,e.w,12)}ctx.restore();drawBar(e.x,e.y-14,e.w,e.hp/e.max,e.type===9?'#d14845':'#c37a4d');if(e.type===9){ctx.font='12px serif';ctx.textAlign='center';ctx.fillStyle='#ead9ad';ctx.fillText(e.name,e.x+e.w/2,e.y-22)}});
    const npc=l.npc,ni=char(npc);if(ni&&ni.complete){const nx=Math.max(140,player.x-130),ny=ground-86+Math.sin(time*3)*3;ctx.globalAlpha=.78;ctx.drawImage(ni,nx,ny,57,86);ctx.globalAlpha=1}
    drawPlayer();slashes.forEach(s=>{ctx.strokeStyle='#e8f8ec';ctx.lineWidth=5;ctx.beginPath();ctx.arc(s.x,s.y,52,s.dir>0?-.8:Math.PI-.8,s.dir>0?.8:Math.PI+.8);ctx.stroke()});particles.forEach(p=>{ctx.globalAlpha=Math.min(1,p.life/12);ctx.fillStyle=p.color;ctx.fillRect(p.x,p.y,p.size,p.size)});ctx.globalAlpha=1;
    ctx.fillStyle='#d8c98e';ctx.fillRect(l.len-75,ground-120,8,120);ctx.fillStyle='#7d3432';ctx.fillRect(l.len-67,ground-116,54,62);ctx.fillStyle='#e6d39b';ctx.font='15px serif';ctx.fillText('归',l.len-48,ground-82);
  }
  function drawPlayer(){const im=char('程潜');const bob=player.onGround&&Math.abs(player.vx)>.3?Math.sin(player.anim*13)*3:0;ctx.save();if(player.inv&&Math.floor(player.inv/5)%2)ctx.globalAlpha=.35;ctx.translate(player.x+player.w/2,player.y+bob);ctx.scale(player.dir,1);if(im&&im.complete)ctx.drawImage(im,-player.w*.75,0,player.w*1.5,player.h);else{ctx.fillStyle='#233a51';ctx.fillRect(-25,0,50,player.h)}ctx.restore();}
  function drawBar(x,y,w,p,c){ctx.fillStyle='#090d10';ctx.fillRect(x,y,w,5);ctx.fillStyle=c;ctx.fillRect(x+1,y+1,(w-2)*Math.max(0,p),3)}
  function loop(t){const dt=Math.min(.033,(t-last)/1000||0);last=t;update(dt);draw();requestAnimationFrame(loop)}
  function toast(s){const e=$('#toast');e.textContent=s;e.classList.add('show');clearTimeout(toast.t);toast.t=setTimeout(()=>e.classList.remove('show'),1800)}
  function renderChapters(){const u=Math.max(1,+localStorage.getItem('liuyao-unlocked')||1);$('#chapterGrid').innerHTML='';levels.forEach((l,i)=>{const b=document.createElement('button');b.disabled=i>=u;b.innerHTML=`<b>${l.title}</b><br>${i<u?l.sub:'尚未解锁'}`;b.onclick=()=>startLevel(i);$('#chapterGrid').appendChild(b)})}
  function home(){state='menu';Object.values(audio).forEach(a=>a.pause());$('#result,#pause,#hud,#touch,#chapters').addClass('hidden');$('#menu').removeClass('hidden');$('#continueBtn').style.display=saved()?'block':'none'}
  function pause(){if(state!=='playing')return;state='paused';$('#pause').removeClass('hidden');$('#touch').addClass('hidden')}
  const map={ArrowLeft:'left',KeyA:'left',ArrowRight:'right',KeyD:'right',ArrowUp:'jump',KeyW:'jump',Space:'jump',KeyJ:'attack',KeyK:'spell'};
  addEventListener('keydown',e=>{if(map[e.code]){keys[map[e.code]]=true;e.preventDefault()}if(e.code==='Escape')state==='playing'?pause():state==='paused'&&resume()});addEventListener('keyup',e=>{if(map[e.code])keys[map[e.code]]=false});
  $('#dialog').onclick=nextDialog;$('#startBtn').onclick=()=>startLevel(0);$('#continueBtn').onclick=()=>startLevel(Math.min(saved()?.level||0,levels.length-1));$('#chapterBtn').onclick=()=>{$('#menu').addClass('hidden');$('#chapters').removeClass('hidden')};$('[data-close="chapters"]').onclick=()=>{$('#chapters').addClass('hidden');$('#menu').removeClass('hidden')};
  const resume=()=>{state='playing';$('#pause').addClass('hidden');$('#touch').removeClass('hidden')};$('#resumeBtn').onclick=resume;$('#pauseBtn').onclick=pause;$('#restartBtn').onclick=()=>startLevel(level);$('#homeBtn').onclick=home;
  $('#musicBtn').onclick=()=>{musicOn=!musicOn;$('#musicBtn').textContent=musicOn?'♫':'×';musicOn?audio[musicTrack].play().catch(()=>{}):Object.values(audio).forEach(a=>a.pause())};
  document.querySelectorAll('#touch button').forEach(b=>{const k=b.dataset.key;const on=e=>{e.preventDefault();keys[k]=true;b.classList.add('touching')},off=e=>{e.preventDefault();keys[k]=false;b.classList.remove('touching')};b.addEventListener('pointerdown',on);b.addEventListener('pointerup',off);b.addEventListener('pointercancel',off);b.addEventListener('pointerleave',off)});
  document.addEventListener('visibilitychange',()=>{if(document.hidden&&state==='playing')pause()});preload();
})();
