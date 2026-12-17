/*
 * Łowca bez rangi · Komora rozdzielcza
 * Self-contained pixel stage and readable combat cues for the game engine.
 * Rendering is native 600×355, 1 pixel = 2 world units, fixed overhead ¾.
 * Everything in this file is built from original shapes and manually authored
 * pixel planes. Combat data is read-only and no artwork is loaded from a CDN.
 */
(() => {
  'use strict';
  const T=2,W=600,H=355, TAU=2*Math.PI;
  const {sin,cos,min,max,round,floor,abs,hypot,PI}=Math;
  const clamp=(n,lo,hi)=>max(lo,min(hi,n));
  const cap=n=>clamp(n,0,1);
  const smooth=n=>{const t=cap(n);return t*t*(3-2*t);};
  const f=(t,d=0)=>Number.isFinite(t)?t:d;
  const oldest=x=>Number.isFinite(x)&&x>=0;
  const rel=(x,y,p)=>p.map(([dx,dy])=>[x+dx,y+dy]);
  const unit=(x)=>round(x/T);
  const hash=(x,y,z=4)=>{
    let n=(Math.imul(x,80283)^Math.imul(y,75829)^Math.imul(z+7,215269))>>>0;
    n=Math.imul(n^(n>>>16),0x7feb352d);n=Math.imul(n^(n>>>15),0x846ca68b);
    return ((n^(n>>>16))>>>0)/4294967296;
  };
  let backdrop,boundsKey='',inkLayer,inkCtx;
  function canvas(){const a=document.createElement('canvas');a.width=W;a.height=H;return a;}
  function px(c,col,x,y,w=1,h=1){if(w<=0||h<=0)return;c.fillStyle=col;c.fillRect(round(x),round(y),round(w),round(h));}
  function poly(c,col,array) {
    if(array.length<3)return;
    const a=round(min(...array.map(p=>p[1]))),b=round(max(...array.map(p=>p[1])));
    c.fillStyle=col;
    for(let y=a;y<b;y++){
      const rows=[];
      for(let i=0,j=array.length-1;i<array.length;j=i++){
        const [ax,ay]=array[j],[bx,by]=array[i],v=y+.5;
        if(v>=min(ay,by)&&v<max(ay,by))rows.push(round(ax+(bx-ax)*(v-ay)/(by-ay)));
      }
      rows.sort((a,b)=>a-b);
      for(let i=0;i<rows.length-1;i+=2)c.fillRect(rows[i],y,max(0,rows[i+1]-rows[i]),1);
    }
  }
  function line(c,col,a,w=1){
    c.fillStyle=col;
    for(let i=1;i<a.length;i++){
      let x=round(a[i-1][0]),y=round(a[i-1][1]),ex=round(a[i][0]),ey=round(a[i][1]);
      const dx=abs(ex-x),dy=-abs(ey-y),sx=ex>x?1:-1,sy=ey>y?1:-1;
      let e=dx+dy;
      for(let q=0;q<1800;q++){
        c.fillRect(x-floor((w-1)/2),y-floor((w-1)/2),w,w);
        if(x===ex&&y===ey)break;
        const k=e*2;
        if(k>=dy){e+=dy;x+=sx;}if(k<=dx){e+=dx;y+=sy;}
      }
    }
  }
  function ellipse(c,col,x,y,w,h){
    const a=[];
    for(let j=0;j<20;j++){const v=j/20*TAU;a.push([x+w*cos(v),y+h*sin(v)]);}
    poly(c,col,a);
  }
  function arc(x,y,r,a,b,m=1,n=18){
    const p=[];
    for(let i=0;i<=n;i++){const t=a+(b-a)*i/n;p.push([x+r*cos(t),y+r*m*sin(t)]);}
    return p;
  }
  function glint(c,x,y,v,z=1){
    px(c,'#f9d692',x-z-v,y,2*z+2*v+1,1);
    px(c,'#f9d692',x,y-z-floor(v*.65),1,2*z+floor(v*1.3)+1);
    px(c,'#fff6d0',x,y,1,1);
  }
  const floorPal=[
    ['#1b1828','#332d43','#40384e','#4c4056'],
    ['#1e1828','#362d40','#43364b','#544456'],
    ['#1e1827','#352d41','#44364c','#4f4152'],
    ['#1a1728','#302b41','#3b344a','#483d53'],
    ['#1c1829','#312c45','#41374f','#4c405a'],
    ['#201b2b','#373047','#463b51','#55485a'],
    ['#221b2c','#3e3244','#4a394a','#5e4959'],
    ['#20182a','#302b42','#40344c','#4e435b']
  ];
  function tile(c,x,y,w,h,look,salt=0){
    const [seam,mid,tint,top]=look;
    const s=1+floor(hash(x,y,9+salt)*3),b=1+floor(hash(y,x,17+salt)*2),d=floor(hash(y,x,2+salt)*3),q=floor(hash(x,y,32)*max(1,w-9));
    const a=rel(x,y,[[0,s],[s+1,0],[w-4-b,-1],[w-1,2],[w-1,h-3],[w-4,h-1],[4,h],[1,h-d]]);
    poly(c,seam,a);
    poly(c,mid,rel(x,y,[[1,s],[s+1,1],[w-4-b,0],[w-2,2],[w-2,h-3],[w-4,h-2],[4,h-1],[2,h-d]]));
    line(c,tint,rel(x,y,[[1,s+1],[s+1,1],[w-4-b,0],[w-2,2]]));px(c,top,x+s+2,y,2+floor(hash(x,y,19)*min(8,w/3)));
    px(c,tint,x+4+q,y+3+floor(hash(x,y,29)*max(1,h-5)),1+floor(hash(x,y,77)*4));
    if(hash(y,x,20+salt)>.52)px(c,seam,x+w-5,y+3+floor(hash(x,y,43)*max(1,h-4)),1+floor(hash(x,y)*3));
    if(hash(y,x,12)>.8)line(c,seam,rel(x,y,[[w-3,h-2],[w-6,h-4],[w-6,h-6],[w-8,h-7]]));
  }
  function capstone(c,x,y,w,h){
    poly(c,'#181324',rel(x,y,[[-w*.53,0],[-w*.54,-h+2],[-w*.4,-h-2],[w*.32,-h-3],[w*.53,-h],[w*.53,0],[w*.46,2],[-w*.37,2]]));
    poly(c,'#3b3046',rel(x,y,[[-w*.47,0],[-w*.46,-h+2],[-w*.34,-h],[w*.3,-h-1],[w*.47,-h+1],[w*.46,0],[-w*.38,1]]));
    line(c,'#5d485d',rel(x,y,[[-w*.48,-h+3],[-w*.35,-h],[w*.26,-h],[w*.45,-h+2]]));
    for(let j=-floor(w*.45);j<w*.4;j+=3){
      const q=hash(x+j,y,4);
      if(q>.17)px(c,q>.62?'#6c5363':'#534056',x+j,y-h+1+(j%3===0?1:0),2);
      if(q>.45)px(c,'#1c1425',x+j,y-1,2);
    }
  }
  function pillar(c,x,y,w,h,fluted=true){
    ellipse(c,'#0f0b1a',x+3,y+1,w*.92,4);
    poly(c,'#1e172b',rel(x,y,[[-w*.35,-3],[-w*.31,-h],[w*.29,-h-2],[w*.34,-4],[w*.19,-2]]));
    px(c,'#48384e',x-w*.28,y-h,w*.53,h-5);
    px(c,'#645064',x-w*.27,y-h+5,w*.079,h-12);
    px(c,'#31263d',x+w*.15,y-h+4,w*.11,h-11);
    if(fluted)for(let f=-round(w*.15);f<round(w*.21);f+=2)px(c,f%3?'#3c2d43':'#544057',x+f,y-h+4,1,h-12);
    for(let k=0;k<8;k++){
      const m=hash(k,x,2),yy=y-h+5+floor(m*max(1,h-11)),xx=x-w*.21+floor(hash(k,y,9)*w*.36);
      px(c,m>.55?'#6e536a':'#2f2236',xx,yy,1+(k%4===0?1:0));
    }
    capstone(c,x,y-h+3,w,6);capstone(c,x,y-4,w*.94,5);capstone(c,x,y,w*1.18,5);
    px(c,'#836477',x-w*.33,y-7,2);px(c,'#735768',x-w*.31,y-h-1,2);
  }
  function arch(c,x,y,w,h,style=0){
    const g=rel(x,y,[[-w*.54,-1],[-w*.54,-h+12],[-w*.39,-h+3],[-w*.17,-h-3],[w*.18,-h-3],[w*.42,-h+4],[w*.55,-h+12],[w*.55,-1]]);
    const a=rel(x,y,[[-w*.37,-2],[-w*.37,-h+13],[-w*.26,-h+8],[-w*.1,-h+3],[w*.11,-h+3],[w*.28,-h+8],[w*.36,-h+13],[w*.36,-2]]);
    poly(c,'#221b31',g);line(c,'#53405b',g.slice(1,7),2);
    poly(c,'#130e20',a);line(c,'#6b526a',a,1);line(c,'#4a364b',[[a[0][0]-2,a[0][1]],[a[1][0]-2,a[1][1]],[a[2][0]-1,a[2][1]-1],[a[3][0],a[3][1]-2],[a[4][0],a[4][1]-2],[a[5][0]+1,a[5][1]-1],[a[6][0]+2,a[6][1]],[a[7][0]+2,a[7][1]]]);
    if(style===0||style===2){
      const y2=y-floor(h*.36);
      for(let f2=-floor(w*.3);f2<=floor(w*.32);f2+=3) {
        const yy=y-h+8+(abs(f2/w)*14);
        px(c,'#31263b',x+f2,yy,2,y-yy-3);px(c,'#645161',x+f2,yy+1,1,y-yy-9);
        if(f2%3===0)px(c,'#938077',x+f2,yy+1);
      }
      line(c,'#2d2736',[[x-w*.33,y2],[x+w*.35,y2]],3);
      if(style===2){line(c,'#724752',[[x-w*.26,y-11],[x+w*.28,y-18]],3);line(c,'#ad755e',[[x-w*.23,y-13],[x+w*.28,y-20]],1);}
    } else {
      for(let j=0;j<5;j++)tile(c,x-w*.31,y-h+11+j*5,w*.61,6,['#1a1328','#3a2a3c','#4e3247','#63455a'],1);
      for(let i of [-1,1])line(c,'#68465d',rel(x,y,[[i*8,-21],[i*4,-18],[i*2,-16],[0,-17]]),1);
      line(c,'#68465d',rel(x,y,[[0,-17],[0,-8]]),2);
    }
    capstone(c,x,y,w*.74,5);
  }
  function rubble(c,x,y,q,mode=0){
    const a=rel(x,y,[[-q*.6,0],[-q*.55,-q*.44],[-q*.32,-q*.71],[q*.06,-q*.88],[q*.38,-q*.76],[q*.49,-q*.36],[q*.37,0],[0,q*.18]]);
    ellipse(c,'#0a0715',x+2,y+2,q*.85,q*.2);
    const blue=['#221e32','#2c2844','#433858','#66506c'];
    const earth=['#2d202e','#3d293c','#59384d','#6d4c61'];
    const k=mode?earth:blue;
    poly(c,k[0],a);
    poly(c,k[1],[a[0],a[1],a[2],a[3],a[4],[x+q*.17,y-q*.38],[x+q*.08,y],a[7]]);
    poly(c,k[2],[a[1],a[2],a[3],a[4],[x+q*.17,y-q*.38],[x-q*.22,y-q*.39]]);
    line(c,k[3],a.slice(2,5));
    line(c,k[0],rel(x,y,[[q*.19,-q*.37],[q*.34,-q*.26],[q*.24,-q*.13]]));
  }
  function ironBox(c,x,y,w,h,steel=false){
    ellipse(c,'#0d0918',x+2,y+1,w*.78,3);
    const a=rel(x,y,[[-w*.54,-2],[-w*.53,-h+1],[-w*.28,-h-3],[w*.39,-h-4],[w*.55,-h],[w*.48,0],[-w*.08,2]]);
    poly(c,'#1a1322',a);
    poly(c,steel?'#38404b':'#4b353c',rel(x,y,[[-w*.48,-2],[-w*.49,-h+2],[w*.47,-h+1],[w*.43,-1],[-w*.09,1]]));
    poly(c,steel?'#465064':'#675147',rel(x,y,[[-w*.47,-h+1],[-w*.27,-h-2],[w*.34,-h-3],[w*.47,-h],[w*.35,-h+1]]));
    line(c,steel?'#6d6c80':'#89715f',a.slice(1,5));
    for(let j=-h+4;j<-2;j+=4){
      line(c,steel?'#292636':'#2b1e2b',rel(x,y,[[-w*.43,j],[w*.35,j+1]]));
      if(j%3!==0)px(c,steel?'#647184':'#6d4d47',x-w*.26,y+j-1,w*.47,1);
    }
    for(const dx of [-w*.32,w*.28]){
      line(c,'#292033',rel(x,y,[[dx+2,-h-2],[dx,-h+2],[dx,-2]]),3);
      line(c,'#8a788b',rel(x,y,[[dx+2,-h-2],[dx,-h+2],[dx,-2]]),1);
      px(c,'#b8937b',x+dx,y-h+1);
    }
  }
  function chain(c,x,y,h,tr=0){
    for(let j=0;j<h;j+=4){
      const s=x+round(sin(j/max(1,h)*PI)*tr);
      px(c,'#1d152b',s-1,y+j,4,4);
      if(j%8===0){px(c,'#795d73',s,y+j,2);px(c,'#523c57',s,y+j+1,1,2);px(c,'#3f3048',s+2,y+j+1,1,2);} 
      else px(c,'#47384d',s+1,y+j-1,1,4);
    }
  }
  function grate(c,x,y,w,h){
    const a=rel(x,y,[[-w*.51,0],[-w*.51,-h+2],[-w*.41,-h],[w*.37,-h],[w*.52,-h+1],[w*.52,0]]);
    poly(c,'#1b182a',a);
    for(let j=2;j<h-1;j+=3){
      line(c,'#413449',rel(x,y,[[-w*.45,-j],[w*.42,-j]]));
      for(let k=-w*.43;k<w*.43;k+=4)px(c,'#2c233a',x+k,y-j+1,1,3);
    }
    line(c,'#665264',a.slice(1,5));line(c,'#32273b',[a[0],a[5]]);
    for(const d of [-w*.47,w*.43])px(c,'#ac846f',x+d,y-h+2);
  }
  function brazier(c,b){
    const {x,y}=b;
    ellipse(c,'#0c0918',x+2,y+1,12,4);
    poly(c,'#1d1020',rel(x,y,[[-8,-1],[-6,-4],[-4,-13],[-2,-16],[4,-16],[6,-4],[9,-1],[6,2],[-7,1]]));
    poly(c,'#4b2d3b',rel(x,y,[[-7,-1],[-4,-5],[-3,-13],[-1,-15],[3,-14],[4,-5],[7,-2],[6,0],[-4,1]]));
    line(c,'#805154',rel(x,y,[[-4,-2],[-3,-6],[-1,-16]]),2);
    poly(c,'#3c2631',rel(x,y,[[-10,-18],[-8,-21],[-2,-22],[5,-22],[9,-20],[10,-17],[6,-13],[-7,-13]]));
    px(c,'#23141e',x-6,y-19,13,3);
    line(c,'#c48159',rel(x,y,[[-9,-18],[-5,-16],[4,-16],[8,-18]]));
    px(c,'#85624e',x-6,y-13,11);px(c,'#b87e58',x-2,y-6,2);
  }
  const fireDrawings=[
    [[-5,0],[-6,-5],[-4,-8],[-4,-11],[-1,-14],[-1,-19],[1,-19],[1,-13],[4,-10],[4,-7],[6,-5],[4,-1],[1,1]],
    [[-6,0],[-5,-4],[-5,-7],[-2,-10],[-3,-15],[-1,-19],[0,-16],[0,-14],[4,-11],[3,-7],[5,-6],[5,-1],[1,1]],
    [[-5,0],[-6,-6],[-4,-9],[-2,-11],[-2,-13],[1,-17],[2,-22],[3,-16],[2,-13],[3,-10],[6,-6],[4,-1],[2,1]],
    [[-4,-1],[-6,-3],[-5,-6],[-4,-10],[-2,-11],[-4,-16],[-1,-19],[0,-18],[1,-13],[4,-9],[4,-7],[6,-5],[5,-1],[1,1]]
  ];
  function fire(c,b,j,t,motion) {
    const {x,y}=b,w=b.dim?.75:1,yy=y-18,frame=(floor(t*8.6+j*2.7)&3);
    const a=fireDrawings[frame];
    poly(c,b.blue?'#342f58':'#6d313c',rel(x,yy,a.map(([u,v])=>[u*1.4*w,v*w*1.15])));
    poly(c,b.blue?'#5264a0':'#de693e',rel(x,yy,a.map(([u,v])=>[u*w,v*w])));
    poly(c,b.blue?'#608fb3':'#ffb75a',rel(x,yy,[[-3,0],[-4,-3],[-2,-7],[-2,-11+frame%2],[1,-14],[1,-7],[4,-4],[3,-1]].map(([u,v])=>[u*w,v*w])));
    poly(c,b.blue?'#a6d9d3':'#ffe587',rel(x,yy,[[-2,0],[-2,-3],[-1,-8],[1,-7],[2,-3],[2,0]].map(([u,v])=>[u*w,v*w])));
    px(c,b.blue?'#b9e8d9':'#fff3b7',x,yy-3,1,2);px(c,b.blue?'#8eb6cb':'#ffc279',x-3,yy,6);
    if(motion)for(let k=0;k<3;k++){
      const u=(t*12+k*13+j*3)%29,ox=round((hash(j,k,12)-.5)*(5+u*.36));
      px(c,b.blue?(u<12?'#6c9db8':'#4a5881'):(u<10?'#f68e53':u<20?'#ae5349':'#694252'),x+ox,yy-10-u*.83,1+(u<8?1:0),1);
    }
  }
  function flood(c,b,active=false){
    const {x,y}=b;
    ellipse(c,'#100a19',x+3,y+1,19,5);
    const mount=rel(x,y,[[-8,1],[-3,-1],[-1,-5],[0,-17],[1,-17],[2,-5],[7,-3],[10,1]]);
    line(c,'#16111b',mount,2);line(c,'#736069',mount);
    line(c,'#554353',rel(x,y,[[0,-10],[-5,-2],[1,1],[9,1]]));
    px(c,'#86674f',x-8,y+1,3,1);px(c,'#86674f',x+8,y+1,3,1);
    poly(c,'#211926',rel(x,y,[[-10,-18],[-10,-26],[-8,-29],[8,-29],[10,-26],[10,-18],[6,-17],[-7,-17]]));
    px(c,'#a47950',x-9,y-27,19,8);px(c,'#392c33',x-7,y-26,15,6);
    px(c,active?'#ffcd7d':'#c69773',x-6,y-25,12,4);px(c,active?'#fff1c1':'#deaa83',x-6,y-24,12,2);
    for(let i=-5;i<7;i+=3)px(c,'#93634e',x+i,y-25,1,1);
    px(c,'#624d4e',x-8,y-28,16);
    px(c,'#a18c95',x+1,y-16,2,2);
    jagCable(c,[[x+2,y-18],[x+5,y-11],[x+3,y-5],[x+5,y+2],[x+12,y+4],[x+19,y+1]],'#7e6151');
  }
  function jagCable(c,a,col){
    line(c,'#100c17',a,3);line(c,col,a);
  }
  function warningTape(c,a,half=5){
    for(let j=1;j<a.length;j++){
      const [x,y]=a[j-1],[xx,yy]=a[j],dx=xx-x,dy=yy-y,n=hypot(dx,dy),nx=-dy/max(1,n),ny=dx/max(1,n);
      for(let q=0;q<n;q+=2){
        const vx=x+dx*q/max(1,n),vy=y+dy*q/max(1,n);const ink=(floor(q/3)&1)?'#bc8d52':'#372a36';
        const s=[vx+nx*.8,vy+ny*.8],t=[vx+nx*half+dx*.06,vy+ny*half+dy*.06];
        line(c,'#180f20',[s,t],3);
        if(hash(round(vx),round(vy),23)<.21)continue;
        line(c,ink,[s,t],2);
      }
    }
  }
  function floorTexture(c,x,y,w,h){
    const l=x-17,r=x+w+19,n=y-8,s=y+h+15;
    for(let row=0;row<(s-n)/9+1;row++){
      const yy=n+row*9;
      for(let col=-1;col<(r-l)/14;col++){
        const xx=l+col*14+(row%2)*7+floor(hash(col,row)*4)-2;
        tile(c,xx,yy+(hash(row,col,7)>.6?1:0),14+floor(hash(row,col,22)*2),9,floorPal[floor(hash(row,col,31)*floorPal.length)]);
      }
    }
    const a=rel(x,y,[[38,61],[50,54],[121,53],[159,58],[184,60],[181,104],[189,128],[172,144],[51,147],[37,135],[34,112]]);
    poly(c,'#1f1b30',a);
    line(c,'#4e4256',a,2);
    const b=a.map(([a,b])=>[a+(a<x+w*.5?2:-2),b+(b<y+h*.5?2:-2)]);
    poly(c,'#333047',b);
    // Fitted central metal slabs dimmer than the stone around them; interrupted
    // bolts and joints, never a fake collision contour in the fighting area.
    for(let j=0;j<8;j++){
      const yy=y+62+j*10,xx=x+39+(j%2)*10;
      for(let i=0;i<7;i++){
        const dx=xx+i*20;
        if(dx<x+47||dx+16>x+178)continue;
        tile(c,dx,yy,21,11,floorPal[(i+j*3)%floorPal.length],5);
        if((i+j)%3===0){px(c,'#736372',dx+3,yy+3);px(c,'#221b2c',dx+15,yy+7,2);}
      }
    }
    for(const [dx,dy] of [[17,47],[36,19],[109,179],[215,151],[224,32],[50,152]]){
      const vx=x+dx,vy=y+dy;
      line(c,'#261e30',rel(vx,vy,[[-7,-5],[-5,-4],[0,-4],[1,1],[4,2],[9,1],[13,5],[14,7],[20,10],[22,9],[28,13]]));
      line(c,'#59465e',rel(vx,vy,[[-7,-6],[-4,-3],[0,-3],[2,2],[9,2]]));
      line(c,'#3f3449',rel(vx,vy,[[4,2],[5,7],[12,8],[14,12],[19,12]]));
    }
    for(const [dx,dy,ww] of [[24,35,13],[60,129,17],[95,24,17],[163,117,15],[208,124,11],[196,53,18],[119,75,9]]){
      const vx=x+dx,vy=y+dy;
      poly(c,'#26253b',rel(vx,vy,[[-ww,-2],[-ww*.66,-5],[-ww*.35,-5],[-ww*.25,-7],[ww*.43,-7],[ww*.67,-4],[ww,-3],[ww*.7,0],[ww*.2,1],[-ww*.6,2],[-ww,1]]));
      for(let j=0;j<9;j++){
        const u=(hash(j,dx,7)-.5)*ww*1.35, a=hash(j,dy,13)-.5;
        if(hash(j,dx,12)>.33)px(c,j%4===0?'#514960':'#38364e',vx+u,vy-2+a*3,1+j%4,1);
      }
    }
  }
  function foundation(c,x,y,w,h){
    const tileMap=canvas(),p=tileMap.getContext('2d'),layer=canvas(),g=layer.getContext('2d');
    floorTexture(p,x,y,w,h);
    const outline=rel(x,y,[[-12,0],[-7,-7],[31,-10],[w-23,-11],[w-3,-8],[w+10,1],[w+8,40],[w+14,63],[w+14,121],[w+8,131],[w+8,h+1],[w+2,h+8],[w-15,h+10],[w-57,h+10],[w-70,h+14],[w-94,h+13],[w-101,h+7],[w-133,h+10],[w-147,h+5],[w-162,h+9],[w-183,h+8],[w-195,h+11],[w-229,h+9],[-6,h+7],[-13,h-8],[-11,140],[-20,132],[-38,132],[-38,93],[-19,93],[-14,86]]);
    poly(g,'#fff',outline);p.globalCompositeOperation='destination-in';p.drawImage(layer,0,0);
    // Drop beneath the plate (the near walls are cut away, not drawn as
    // opaque battlements on top of a zone the combat engine lets you occupy).
    poly(c,'#100c1e',outline.map(([x,y])=>[x+2,y+22]));
    poly(c,'#1b1429',outline.map(([x,y])=>[x+1,y+13]));
    for(let j=0;j<outline.length-1;j++){
      const [ax,ay]=outline[j],[bx,by]=outline[j+1];
      if(ay<y+h-2&&by<y+h-2)continue;
      poly(c,'#241a30',[[ax,ay],[bx,by],[bx+1,by+10],[ax+1,ay+9]]);
      for(let q=0;q<hypot(bx-ax,by-ay);q+=3){
        const v=q/max(1,hypot(bx-ax,by-ay)),rx=ax+(bx-ax)*v,ry=ay+(by-ay)*v;
        if(hash(rx|0,ry|0,8)>.27)px(c,'#493951',rx,ry+2,1,1+floor(hash(rx|0,ry|0,4)*10));
        if(hash(ry|0,rx|0,3)>.86)rubble(c,rx,ry+9,4+hash(rx|0,ry|0,9)*9);
      }
    }
    c.drawImage(tileMap,0,0);line(c,'#4d3e56',outline);
    return outline;
  }
  function upperWall(c,x,y,w,h){
    const a=rel(x,y,[[-17,2],[-16,-37],[-8,-53],[21,-62],[56,-62],[76,-68],[118,-65],[138,-71],[182,-65],[210,-72],[251,-64],[w+12,-52],[w+13,3]]);
    poly(c,'#20162b',a);
    const dry=canvas(),d=dry.getContext('2d'),mask=canvas(),m=mask.getContext('2d');poly(m,'#fff',a);
    for(let j=0;j<13;j++){
      const yy=y-65+j*5;
      for(let t=-1;t<30;t++){
        const xx=x+10*t+(j%2)*5;
        tile(d,xx,yy,10,5,['#191021','#34263a','#47314a','#5a3e57'],j%3);
      }
    }
    d.globalCompositeOperation='destination-in';d.drawImage(mask,0,0);c.drawImage(dry,0,0);
    line(c,'#665169',a.slice(2,12),2);
    // A natural cavern swallowing the compact surveys built into the old stone.
    pillar(c,x+3,y+2,18,59);
    arch(c,x+42,y-1,64,43,0);
    pillar(c,x+70,y+2,16,56);
    arch(c,x+104,y-1,48,53,1);
    pillar(c,x+127,y+2,18,62);
    arch(c,x+163,y,61,44,2);
    pillar(c,x+191,y+3,17,57);
    arch(c,x+222,y+1,55,50,0);
    pillar(c,x+w-3,y+2,20,59);
    for(const [dx,dy,tr] of [[21,-48,2],[88,-60,2],[143,-59,-2],[218,-61,3]]){
      const ox=x+dx,oy=y+dy;chain(c,ox,oy,25+tr*4,tr);
      px(c,'#80637b',ox-1,oy-1,3,2);
    }
    for(let i=0;i<18;i++){
      const xx=x+floor(hash(i,18)*w),dx=hash(i,59);
      if(dx<.55)rubble(c,xx,y-1,5+dx*8);
      else if(i%3===0)rubble(c,xx,y-48+dx*15,7+dx*11);
    }
  }
  function rimDetails(c,x,y,w,h){
    for(const xx of [x+14,x+69,x+174,x+w-12]){
      line(c,'#392b45',[[xx,y+h+3],[xx+6,y+h+10],[xx+12,y+h+10]],2);
      for(let i=0;i<9;i++){
        const vx=xx+floor(hash(i,xx,33)*34)-18,vy=y+h+floor(hash(i,xx,34)*30);
        if(vy>y+h+7)rubble(c,vx,vy,3+hash(i,xx,41)*7,i%3===1);
      }
    }
    warningTape(c,[[x-5,y+17],[x-5,y+81]]);
    warningTape(c,[[x-5,y+140],[x-5,y+h-5]]);
    warningTape(c,[[x+w+1,y+28],[x+w+1,y+h-14]]);
    warningTape(c,[[x+15,y+h+3],[x+72,y+h+3]]);
    warningTape(c,[[x+157,y+h+3],[x+w-15,y+h+3]]);
    const doors=[y+89,y+135];
    for(const yy of doors){
      pillar(c,x-17,yy+3,12,24,false);
      pillar(c,x+w+11,yy+2,16,38,false);
    }
    for(const dy of [84,92,102,112,122,130]){
      const yy=y+dy;line(c,'#312436',[[x+w+4,yy],[x+w+17,yy+4]],2);
      line(c,'#7c5e70',[[x+w+4,yy],[x+w+17,yy+4]]);
    }
    grate(c,x+w+10,y+137,18,38);
    warningTape(c,[[x+w+3,y+101],[x+w+18,y+109]]);
    warningTape(c,[[x+w+3,y+116],[x+w+18,y+123]]);
    // Ramps barely lit in the empty west shaft, and some external pipes.
    for(let j=0;j<5;j++){
      const xx=x-38+j*5;line(c,'#654955',[[xx,y+96],[xx,y+128]],1);
    }
    line(c,'#251b30',[[x-28,y+20],[x-24,y+31],[x-24,y+70],[x-33,y+82]],3);
    line(c,'#7a5a58',[[x-30,y+20],[x-26,y+31],[x-26,y+70],[x-33,y+80]],1);
    line(c,'#1c1428',[[x-24,y+143],[x-21,y+149],[x-21,y+179],[x-25,y+198],[x-30,y+217]],3);
    line(c,'#584053',[[x-24,y+143],[x-22,y+150],[x-22,y+179],[x-26,y+198],[x-29,y+217]],1);
  }
  function equipment(c,x,y,w,h){
    const lamps=[
      {x:x+23,y:y+23,r:65,k:'flood'},{x:x+155,y:y+13,r:68,k:'flood'},
      {x:x+w-10,y:y+65,r:56,k:'flood',dim:true},{x:x+w-45,y:y+h+5,r:40,k:'fire',blue:true,dim:true}
    ];
    const q=x+w-35,v=y+6;
    ironBox(c,q,y+15,23,15,true);ironBox(c,q+17,y+14,15,11,true);
    ironBox(c,x+52,y+13,24,14,true);
    ironBox(c,x-11,y+152,18,14,true);ironBox(c,x-14,y+164,17,12,true);
    ironBox(c,x+32,y+h+9,22,12,true);ironBox(c,x+49,y+h+9,17,12,true);
    // Case battery + wire, and portable lantern from the prologue gallery.
    px(c,'#2c2434',q-16,v-1,18,8);px(c,'#8e6e52',q-15,v,15,4);
    px(c,'#313845',q-12,v-2,10,4);px(c,'#53717d',q-11,v-2,8,2);
    px(c,'#8bbba4',q-10,v-1,2);
    jagCable(c,[[x+21,y+8],[x+34,y+10],[x+47,y+9],[x+58,y+14],[x+73,y+13],[x+86,y+10],[x+98,y+12],[x+103,y+22],[x+114,y+22],[x+124,y+17],[x+137,y+15],[x+155,y+12]],'#856657');
    jagCable(c,[[q-14,v+4],[q-11,v+6],[q-6,v+11],[q-2,v+23],[q+6,v+25],[q+12,v+32],[q+14,v+42],[q+20,v+45],[q+24,v+57]],'#705562');
    for(const b of lamps)b.k==='flood'?flood(c,b,false):brazier(c,b);
    grate(c,x+78,y+h-7,25,11);grate(c,x+w-75,y+h-7,25,11);
    return lamps;
  }
  function shade(c,lamps,room){
    const i=c.getImageData(0,0,W,H),d=i.data;
    const cx=room.x+room.w*.52,cy=room.y+room.h*.47;
    for(let q=0;q<d.length;q+=4){
      const x=(q/4)%W,y=floor(q/4/W),r=d[q],g=d[q+1],b=d[q+2], lum=(r+g+b)/3;
      let w=0,k=0; const lit=.66+min(1.3,lum*.05)*.27, lit2=min(1,lum/24);
      for(const src of lamps){
        const dx=x-src.x,dy=y-src.y,rz=src.r;
        if(abs(dx)>rz||abs(dy)>rz)continue;
        const u=max(0,1-hypot(dx,dy*(dy<0?1.18:.72))/rz);
        if(!src.blue)w+=u*u*(dy<0?.65:1.04);
        else k+=u*u;
      }
      const m=max(0,1-hypot((x-cx)*.99,(y-cy)*1.13)/123)*.44;
      const warm=min(.81,round(w*26)/26)*lit*lit2,cold=min(.64,round((k+m)*24)/24)*lit*lit2;
      const exposure=.83+warm*.25;
      d[q]=min(255,round(r*exposure+warm*(75+lum*.21)+cold*4));
      d[q+1]=min(255,round(g*exposure+warm*(45+lum*.2)+cold*25));
      d[q+2]=min(255,round(b*exposure+warm*6+cold*48+(lum>20?4:0)));
    }
    c.putImageData(i,0,0);
  }
  function create(room) {
    const {x,y,w,h}=room,screen=canvas(),c=screen.getContext('2d',{alpha:false});
    px(c,'#080710',0,0,W,H);
    // Prior mining terraces and dropped equipment platform sit well below.
    for(const [i,j] of [[x-39,y+44],[x-28,y+180],[x+w+37,y+42],[x+w+37,y+h+29],[x+91,y+h+51],[x+179,y+h+38]]){
      const out=rel(i,j,[[-29,3],[-25,-8],[-8,-15],[3,-13],[21,-16],[33,-8],[28,8],[17,17],[-6,21],[-19,14]]);
      poly(c,'#130d20',out);line(c,'#24162d',out.slice(1,7));
      for(let q=0;q<8;q++){
        const u=hash(q,i,3),v=hash(q,j,2);
        px(c,'#2b1d32',i-21+floor(u*42),j-11+floor(v*24),1+(q%5===0?2:0));
        if(q%3===0)rubble(c,i-16+floor(u*39),j-6+floor(v*18),3+v*7,1);
      }
    }
    const a=rel(x,y,[[-39,33],[-31,27],[-25,27],[-19,33],[-17,43],[-8,48],[-2,68],[-2,101],[-23,97],[-31,87],[-38,76]]);
    poly(c,'#140f22',a);line(c,'#2f223a',a,2);
    const p=rel(x+w,y,[[8,46],[16,47],[26,68],[30,99],[28,127],[34,140],[26,153],[17,163],[7,159]]);
    poly(c,'#160f20',p);line(c,'#38243d',p,2);
    foundation(c,x,y,w,h);
    upperWall(c,x,y,w,h);
    rimDetails(c,x,y,w,h);
    const lights=equipment(c,x,y,w,h);
    shade(c,lights,room);
    return {screen,lights};
  }
  const quick={
    edge:'#140d21', deep:'#252639', dark:'#303747', main:'#414b59', light:'#546674', bright:'#71899a', cold:'#8bb9c2', fur:'#283647', rivet:'#7e7e8d', mouth:'#422239', enamel:'#def0c4', eye:'#ffcf73', pupils:'#be603e'
  };
  const heavy={
    edge:'#190e1c',deep:'#392634',dark:'#4e3643',main:'#625059',light:'#876470',bright:'#a27b7b',cold:'#c78d8c',fur:'#42303e',rivet:'#abb0a8',mouth:'#50263b',enamel:'#ffdcac',eye:'#ff975f',pupils:'#d14442'
  };
  function wolfTail(c,flipX,flipY,P,s=0,heavy=false){
    const t=-7+s,q=heavy?-14:-17;
    poly(c,P.edge,[[flipX*(q+7),flipY*-10],[flipX*(q+1),flipY*-14],[flipX*(q-2),flipY*(t-8)],[flipX*(q-4),flipY*(t-8)],[flipX*(q-2),flipY*(t-5)],[flipX*(q-1),flipY*(t-1)],[flipX*(q+5),flipY*t],[flipX*(q+7),flipY*-8]]);
    line(c,P.dark,[[flipX*(q+7),flipY*-10],[flipX*(q+4),flipY*-11],[flipX*q,flipY*(t-4)],[flipX*(q-2),flipY*(t-6)]],2);
    px(c,P.light,flipX*(q+2),flipY*(t-3),1);
  }
  function wolfLeg(c,point,P,p){ 
    const [x,y,length,bend]=point,path=[[x,y],[x+bend,y+length-3],[x+bend+2+p,y+length]];
    line(c,P.edge,path,4);
    line(c,P.dark,path.slice(0,2),3);
    px(c,P.main,x-1,y+1,2,2);
    line(c,P.light,[path[1],path[2]],2);
    const [ex,ey]=path[2];
    px(c,P.edge,ex-2,ey,5,2);
    px(c,P.bright,ex-1,ey-1,3);
  }
  function wolfSide(c,P,armored,move,low,pounce,flip,time) {
    // When seen east/west, the nearer shoulder and paw cover the far ones.
    // Front and rear versions cover the full depth; these are not the same
    // side silhouette rotated onto a plane.
    const extra=armored?3:0,dx=pounce?3:-low,dy=low*.68;
    const hips=[-9-extra,1+extra],leg=(x,y,n,lean)=>[x,y,n,lean];
    wolfTail(c,1,1,P,move*.9,armored);
    wolfLeg(c,leg(hips[0],-9,11,-2+move),P,-move);
    wolfLeg(c,leg(hips[1]+1,-9,10,1-move),P,move);
    const a=[[-13-extra,-8],[-15-extra,-12],[-12-extra,-17],[-6-extra,-19],[0,-17],[4+extra,-18],[9+extra,-16],[11+extra,-12],[9+extra,-9],[6+extra,-7],[3+extra,-7],[-2,-8],[-6-extra,-7],[-11-extra,-6]];
    poly(c,P.edge,a);poly(c,P.dark,a.map(([x,y])=>[x*.94,y+1]));
    poly(c,P.main,[[-12-extra,-12],[-10-extra,-15],[-7-extra,-17],[-2,-16],[2,-16],[5+extra,-17],[9+extra,-14],[8+extra,-11],[3+extra,-10],[0,-10],[-5-extra,-12],[-9-extra,-10]]);
    poly(c,P.light,[[-12-extra,-13],[-9-extra,-16],[-6-extra,-17],[-2,-15],[3+extra,-15],[5+extra,-14],[1+extra,-12],[-4-extra,-12],[-9-extra,-11]]);
    line(c,P.bright,[[-11-extra,-14],[-8-extra,-16],[-6-extra,-16],[-3-extra,-15],[0,-15]]);
    line(c,P.fur,[[-10-extra,-10],[-6-extra,-11],[-3,-10],[1+extra,-9],[5+extra,-10]]);
    if(armored){
      for(const [x,y,sz] of [[-13,-15,6],[-7,-17,6],[-1,-17,7],[6,-17,6]]){
        poly(c,P.edge,rel(x,y,[[-2,-2],[sz-1,-3],[sz,-1],[sz-1,2],[sz-3,3],[-1,2]]));
        poly(c,P.main,rel(x,y,[[-1,-2],[sz-2,-2],[sz-1,0],[sz-4,2],[-1,1]]));
        line(c,P.bright,rel(x,y,[[0,-2],[sz-3,-2],[sz-2,-1]]));
        if(sz===7)px(c,'#b19b8d',x+2,y,1,1);
      }
    }else{
      const spine=[[-9,-17],[-6,-18],[-4,-17],[-2,-19],[1,-17],[4,-18],[7,-16]];
      line(c,P.cold,spine);px(c,P.cold,-7,-15,2);px(c,P.bright,0,-13,2);
    }
    wolfLeg(c,leg(hips[0]+1,-7,11,move-1),P,move);
    wolfLeg(c,leg(hips[1]-1,-7,11,-move+1),P,-move);
    const head=[ [4+extra,-13],[6+extra,-18],[8+extra,-20],[7+extra,-24],[9+extra,-25],[12+extra,-21],[14+extra,-20],[16+extra,-18],[19+extra,-18],[22+extra,-14],[21+extra,-11],[16+extra,-10],[12+extra,-10],[9+extra,-8],[6+extra,-9] ];
    const x2=dx,y2=dy+(armored?1:0);
    poly(c,P.edge,rel(x2,y2,head));
    poly(c,P.main,rel(x2,y2,[[5+extra,-13],[7+extra,-17],[9+extra,-21],[8+extra,-24],[11+extra,-20],[14+extra,-19],[16+extra,-17],[19+extra,-16],[20+extra,-14],[17+extra,-12],[11+extra,-11],[8+extra,-10]]));
    poly(c,P.light,rel(x2,y2,[[7+extra,-15],[9+extra,-18],[11+extra,-19],[14+extra,-18],[16+extra,-16],[19+extra,-16],[21+extra,-14],[17+extra,-13],[14+extra,-16],[11+extra,-14],[9+extra,-12]]));
    line(c,P.bright,rel(x2,y2,[[8+extra,-23],[10+extra,-20],[13+extra,-19],[16+extra,-17],[18+extra,-17]]));
    line(c,P.edge,rel(x2,y2,[[15+extra,-11],[18+extra,-12],[22+extra,-13]]),2);
    px(c,P.mouth,18+extra+x2,-12+y2,3,pounce?3:1);
    px(c,P.enamel,17+extra+x2,-12+y2,1,pounce?3:2);
    px(c,P.enamel,20+extra+x2,-13+y2,1,2);
    px(c,P.eye,14+extra+x2,-16+y2,2,1);
    if(pounce||low>.1){px(c,'#ffe8a6',15+extra+x2,-16+y2,1);px(c,P.pupils,12+extra+x2,-16+y2,1);}
    if(armored){
      line(c,P.rivet,rel(x2,y2,[[7+extra,-11],[9+extra,-16],[10+extra,-19],[10+extra,-21]]),1);
      px(c,P.rivet,13+extra+x2,-14+y2);
    }
  }
  function wolfOver(c,P,armored,move,low,pounce,north){
    const w=armored?9:7, q=pounce?3:-low;
    const body=[[-4,-23],[-w,-20],[-w-1,-15],[-w,-10],[-w,-6],[-w+2,-3],[-4,-3],[0,-5],[4,-3],[w-2,-3],[w,-7],[w+1,-13],[w,-17],[w-1,-21],[4,-23]];
    line(c,P.edge,[[0,-20],[move,-26],[move-1,-29],[move-2,-33]],3);
    line(c,P.light,[[0,-20],[move,-26],[move-1,-29],[move-2,-33]],1);
    for(const j of [-1,1]){
      const x=j*(w-1),d=move*j;
      const yy=north?-1:3;
      wolfLeg(c,[x,-11,9+d,j],P,j);
      wolfLeg(c,[x+j,-19,10-d,-j],P,-j);
    }
    poly(c,P.edge,body);poly(c,P.dark,body.map(([x,y])=>[x*.9,y+1]));
    poly(c,P.main,[[-3,-22],[-w+1,-18],[-w+1,-11],[-w+2,-6],[-4,-5],[4,-5],[w-2,-7],[w,-13],[w-2,-20],[4,-22]]);
    poly(c,P.light,[[-3,-21],[-w+2,-19],[-4,-15],[-4,-12],[4,-12],[4,-15],[w-2,-18],[4,-21]]);
    if(armored)for(let j=0;j<4;j++){
      const y=-21+j*4;
      poly(c,P.fur,rel(0,y,[[-7,-2],[-3,-3],[3,-3],[7,-1],[5,1],[0,2],[-6,1]]));
      line(c,P.bright,rel(0,y,[[-6,-2],[-3,-2],[2,-2],[6,-1]]));
      px(c,P.rivet,-1,y-1,2);
    }else line(c,P.cold,[[0,-21],[-1,-18],[0,-16],[0,-13],[1,-9]]);
    const ly=north?-21-q:-7+q, a=[[-7,-6],[-7,-13],[-5,-14],[-3,-10],[-2,-8],[3,-8],[5,-11],[7,-13],[8,-13],[8,-6],[7,-1],[5,2],[3,4],[-1,4],[-5,2],[-8,-1]];
    poly(c,P.edge,rel(0,ly,a));poly(c,P.main,rel(0,ly,[[-6,-5],[-6,-11],[-2,-7],[3,-7],[6,-10],[7,-11],[7,-5],[6,-1],[3,2],[-2,2],[-6,-1]])); 
    poly(c,P.light,rel(0,ly,[[-6,-4],[-3,-7],[3,-7],[6,-5],[3,-1],[-3,-1]]));
    line(c,P.bright,rel(0,ly,[[-6,-9],[-6,-7],[-3,-5],[-3,-3],[2,-3],[5,-5],[6,-8]]));
    if(!north){
      px(c,P.eye,-5,ly-2,2,1);px(c,P.eye,4,ly-2,2,1);
      px(c,P.mouth,-3,ly+2,7,pounce?3:2);px(c,P.edge,-1,ly+3,3,1);
      px(c,P.enamel,-3,ly+1,1,pounce?3:2);px(c,P.enamel,3,ly+1,1,pounce?3:2);
    }else{
      line(c,P.rivet,rel(0,ly,[[-5,-3],[-2,-2],[1,-2],[4,-3]]),1);
    }
  }
  function wolf(c,e,t,motion){
    const age=e.phaseAge||0, isHeavy=e.type==='shell', P=isHeavy?heavy:quick;
    const face=f(e.state==='windup'||e.state==='strike'?e.angle:e.facing,0);
    const a=round(face/(PI*.5))&3,vertical=!!(a&1),north=a===3;
    const shadeX=unit(e.x),shadeY=unit(e.y),w=e.r*.77+(isHeavy?3:0);
    const run=e.state==='approach', isHit=oldest(e.hitAge)&&e.hitAge<.12;
    const dead=e.state==='dead', step=motion?[0,2,0,-2][floor(t*(isHeavy?8:11)+e.x*.03)&3]:0;
    const low=e.state==='windup'?2:0, pounce=e.state==='strike';
    ellipse(c,dead?'#1b1427':'#130e20',shadeX,shadeY+1,w,isHeavy?5:3.8);
    if(dead){
      c.save();c.translate(shadeX,shadeY);c.scale(cos(face)<0?-1:1,1);
      poly(c,'#271b30',[[-20,1],[-18,-2],[-12,-3],[-9,-8],[-3,-9],[3,-7],[9,-7],[12,-3],[18,-3],[19,0],[14,2],[8,1],[3,3],[-12,3]]);
      poly(c,isHeavy?'#543946':'#373249',[[-13,-3],[-9,-6],[-3,-8],[2,-6],[10,-5],[14,-3],[17,-2],[16,1],[9,1],[3,2],[-3,-1],[-10,1]]);
      line(c,isHeavy?'#785663':'#4c4660',[[-8,-6],[-2,-8],[1,-7],[5,-6],[6,-5]]);
      c.restore();return;
    }
    const lifted=(pounce&&motion?1+(isHeavy?1:2):0), bob=run&&motion?round(abs(step)*.5):0;
    c.save();c.translate(shadeX+(isHit&&motion?round(cos(face)*-1):0),shadeY-lifted-bob);
    if(vertical)wolfOver(c,P,isHeavy,run?step:0,low,pounce,north);
    else {
      c.scale(a===2?-1:1,1);
      wolfSide(c,P,isHeavy,run?step:0,low,pounce,a===2,t);
    }
    c.restore();
    // A readable silhouette flash without replacing the drawn character.
    if(isHit&&e.hitAge<.075){
      const xy=shadeY-15-lifted-bob;
      line(c,'#ffe3bd',[[shadeX-(isHeavy?9:7),xy],[shadeX-3,xy-3],[shadeX+4,xy-4]],1);
      px(c,'#fff6db',shadeX+5,xy-4,2);
    }
    if(e.type==="echo")return;
    const hw=isHeavy?16:13,barY=shadeY-(vertical?34:27)-(isHeavy?2:0)-lifted-bob;
    const l=round(cap(e.hp/max(1,e.maxHp))*hw);
    px(c,'#100c16',shadeX-floor(hw/2)-1,barY-1,hw+2,4);
    px(c,'#4e2838',shadeX-floor(hw/2),barY,hw,2);
    px(c,(e.state==='windup')?'#ffd180':isHeavy?'#c75456':'#be6574',shadeX-floor(hw/2),barY,l,2);
    if(l>2)px(c,'#e69685',shadeX-floor(hw/2),barY,l,1);
  }
  function warning(c,e,motion){
    const live=e.state==='windup', strike=e.state==='strike';
    if(!live&&!strike)return;
    const x=unit(e.x),y=unit(e.y),r=e.reach/T;
    const s=e.angle,h=min(PI-.0001,e.arc||.8);
    const q=cap(e.phaseAge/max(.01,e.phaseDuration));
    const a=arc(x,y,r,s-h,s+h,1,16), b=[[x,y],...a,[x,y]];
    if(live){
      const late=q>.72;
      poly(c,late?'#dc382f75':'#7e233955',b);
      // The solid charge line closes the distance, while the full outline
      // already indicates exactly which part of the room the AI can hit.
      const cr=2+q*(r-2);
      const ca=arc(x,y,cr,s-h,s+h,1,12);
      line(c,late?'#f06752':'#a34d4a',ca,1);
      const border=late?'#ff8b67':'#e06060';
      line(c,'#301323',b,2);line(c,border,b,1);
      for(let j=0;j<a.length-1;j++){
        if(j%3!==0||late)continue;
        line(c,'#ffc079',[a[j],a[j+1]],1);
      }
      // Arrowhead drawn as a world-space pointer, not a directional HUD.
      for(let j=0;j<2;j++){
        const d=r*.32+j*r*.23;
        line(c,late?'#ffd397':'#cc6570',[[x+cos(s-h*.42)*(d-3),y+sin(s-h*.42)*(d-3)],[x+cos(s)*(d+4),y+sin(s)*(d+4)],[x+cos(s+h*.42)*(d-3),y+sin(s+h*.42)*(d-3)]],1);
      }
      return;
    }
    const dmg=motion?cap(1-q):.35;
    if(dmg<=.03)return;
    const ra=r*.88;
    const sr=arc(x,y,ra,s-h*.52,s+h*.52,1,12);
    c.save();c.globalAlpha=.6*dmg;
    poly(c,'#bd413c',[[x,y],...sr]);
    line(c,'#ee7458',sr,2);
    c.restore();
  }
  function star(c,x,y,age,enemy=true,amplified=false,motion=true){
    const q=motion?cap(age):.28,u=(motion?9:5)+round(q*(amplified?16:10)),v=round(u*.76);
    const hot=enemy?'#ffe6b6':'#ffb4a1',bright=enemy?'#fff5dc':'#ffe6d7',edge=enemy?amplified?'#88d9d4':'#e89c60':'#ed5c55';
    const a=rel(x,y,[[-2,-3],[-1,-v],[2,-3],[3,-3],[u,-5],[4,0],[3,2],[5,v],[1,4],[-1,3],[-u,5],[-3,1],[-5,0],[-u,-3]]);
    poly(c,edge,a);poly(c,hot,rel(x,y,[[-1,-v*.68],[2,-2],[u*.72,-4],[4,0],[3,2],[5,v*.69],[0,2],[-u*.7,3],[-3,1],[-4,-1]]));
    px(c,bright,x-2,y-2,5,4);px(c,bright,x,y-round(v*.8),1,v+2);
    if(motion)for(let k=0;k<8;k++){
      const n=k/8*TAU+q*.4,r=(u+round(q*12))*.65+hash(k,39,12)*9,xx=x+cos(n)*r,yy=y+sin(n)*r*.75;
      if(k%2===0)line(c,edge,[[xx,yy],[xx+cos(n)*4,yy+sin(n)*4]]);
      else px(c,hot,xx,yy,2-q,1);
    }
  }
  function slash(c,fx,motion){
    const u=motion?cap(fx.age/max(.01,fx.duration)):.23;
    const x=unit(fx.x),y=unit(fx.y)-9;
    const theta=fx.angle||0, reach=fx.reach/T, swing=fx.arc||.94;
    const from=theta-swing,to=theta+swing;
    const v=smooth(u),counter=!!fx.counter,glance=fx.combo===2;
    const a=from+.21*v,b=to-.08*v,r=reach-(motion?round(u*3):0);
    const outline=arc(x,y,r,a,b,.85);
    const interior=arc(x,y,r-5.7+(fx.combo===3?0:1.6),a+.11,b-.018,.85).reverse();
    c.save();c.globalAlpha=motion?.95*(1-u*.55):.9;
    poly(c,counter?'#4d899b':'#9e6548',[...outline,...interior]); 
    const alpha=cap(1-u*.7);
    c.globalAlpha=alpha;
    const rim=arc(x,y,r-1.6,a+.025,b-.02,.85,nFor(r));
    line(c,counter?'#e1fff1':'#fff4d0',rim,1);
    line(c,counter?'#9aeadd':'#e9b179',arc(x,y,r-4.1,a+.07,b-.06,.85),1);
    const head=glance?from+(to-from)*.23:from+(to-from)*.77;
    const nx=x+cos(head)*r,ny=y+sin(head)*r*.85;
    line(c,counter?'#ceede0':'#ffe6b0',[[nx-cos(head)*8,ny-sin(head)*6],[nx,ny]],1);
    px(c,'#fff9e8',nx,ny,2,1);
    if(motion)for(let j=0;j<13;j++){
      const jx=j/12,t=a+(b-a)*jx;
      const span=r+hash(j,fx.combo,2)*9*u;
      if(j%3===0)px(c,counter?'#99d6d2':'#edb68d',x+cos(t)*span,y+sin(t)*span*.85,1);
    }
    c.restore();
    function nFor(r){return max(14,round(r*.78));}
  }
  const glyphs={
    0:['111','101','101','101','111'],1:['010','110','010','010','111'],
    2:['111','001','111','100','111'],3:['111','001','111','001','111'],
    4:['101','101','111','001','001'],5:['111','100','111','001','111'],
    6:['111','100','111','101','111'],7:['111','001','010','010','010'],
    8:['111','101','111','101','111'],9:['111','101','111','001','111']
  };
  function number(c,x,y,n,ink){
    const chars=String(round(abs(n))).slice(0,3);
    const w=chars.length*4-1, left=round(x-w/2), top=round(y)-4;
    for(let i=0;i<chars.length;i++){
      const k=glyphs[chars[i]];if(!k)continue;
      for(let j=0;j<k.length;j++)for(let q=0;q<3;q++)if(k[j][q]==='1')px(c,'#211223',left+i*4+q-1,top+j-1,3,3);
    }
    for(let i=0;i<chars.length;i++){
      const k=glyphs[chars[i]];if(!k)continue;
      for(let j=0;j<k.length;j++)for(let q=0;q<3;q++)if(k[j][q]==='1')px(c,ink,left+i*4+q,top+j,1,1);
    }
  }
  function hurtFlashes(c,fx,motion){
    const q=motion?cap(fx.age/max(.01,fx.duration)):.24;
    const friendly=fx.kind==='hit', x=unit(fx.x), y=unit(fx.y)-(friendly?13:15);
    c.save();c.globalAlpha=motion?cap((1-q)*1.46):.95;
    if(q<.73)star(c,x,y,q,friendly,fx.counter,motion);
    if(Number.isFinite(fx.damage))number(c,x+3,y-17-(motion?round(q*12):0),fx.damage,friendly?(fx.counter?'#c3fff1':'#fff1c8'):'#ffc2a3');
    c.restore();
  }
  function evasion(c,fx,p,motion){
    const u=motion?cap(fx.age/max(.01,fx.duration)):.35, x=unit(p.x),y=unit(p.y);
    const sx=unit(fx.x),sy=unit(fx.y),a=fx.angle;
    if(fx.kind==='perfect'){
      const r=12+u*12,dim=motion?cap((1-u)*1.28):.94;
      c.save();c.globalAlpha=dim;
      for(let i=0;i<4;i++){
        const k=i*PI/2-.23,m=k+.41;
        line(c,'#8fd4da',arc(x,y,r,k,m,.66),1);
        line(c,'#cadfdb',arc(x,y,r-2,k+.09,m-.11,.66),1);
      }
      if(motion)for(let j=0;j<9;j++){
        const b=j/9*TAU+.36,y1=y+round(sin(b)*(r+4)*.68),x1=x+round(cos(b)*(r+5));
        px(c,'#deffec',x1,y1,1);
      }
      c.restore();return;
    }
    if(!motion)return;
    const vx=x-sx,vy=y-sy,len=hypot(vx,vy);
    if(len<2)return;
    const v=1-u,a1=a-PI*.5;
    c.save();c.globalAlpha=cap(v*.68);
    for(let j=0;j<7;j++){
      const f=hash(j,3,34),q=hash(j,10,57),xx=sx+vx*f+cos(a1)*(-8+j*2.7),yy=sy+vy*f+sin(a1)*(-8+j*2.7)-3;
      const g=min(len,7+q*7)*(1-f);
      if(j%2===0)line(c,'#a1c9d5',[[xx,yy],[xx-cos(a)*g,yy-sin(a)*g]],1);
      else line(c,'#536685',[[xx,yy],[xx-cos(a)*g,yy-sin(a)*g]],2);
    }
    c.restore();
  }
  function heroKnife(c,p,b,motion){
    const atk=b.attack,eva=b.dash;
    const x=unit(p.x),y=unit(p.y);
    const a=atk?atk.angle:f(p.facing);
    const pre=atk?atk.age<atk.windup:false;
    const cross=atk?(pre?-.62:Math.min(.93,(atk.age-atk.windup)*8)-.32):-.34;
    const swing=atk?.combo===2?-cross:cross;
    const aim=a+swing,nx=cos(aim),ny=sin(aim);
    const root=[x+cos(a+PI*.45)*4,y-10+sin(a+PI*.45)*3], hand=[root[0]+nx*(eva?5:atk?6:1),root[1]+ny*(eva?2:atk?5:1)];
    const big=b.gear?.[0]===1,twin=b.gear?.[0]===2;
    const length=(atk?10:6)+(big?8:twin?3:0);
    const tip=[hand[0]+nx*length,hand[1]+ny*length];
    const flat=[tip[0]-nx*2-sin(aim)*2,tip[1]-ny*2+cos(aim)*2], edge=[hand[0]-sin(aim)*1,hand[1]+cos(aim)*1];
    if(eva)return;
    if(atk){
      line(c,'#281b2b',[root,hand],3);line(c,'#5d735e',[root,hand],2);
      px(c,'#e1dcba',hand[0]-1,hand[1]-1,2,2);
    }
    if(big){
      line(c,'#382131',[hand,tip],5);
      line(c,'#d58b54',[hand,tip],3);
    }else if(twin){
      const h=[x+cos(a-PI*.45)*5,y-10+sin(a-PI*.45)*4];
      const v=[h[0]+length*cos(a-swing),h[1]+length*sin(a-swing)];
      line(c,'#212238',[h,v],3);line(c,'#81f1ff',[h,v]);
    }
    poly(c,'#302234',[hand,tip,flat,edge]);
    line(c,atk?.counter?'#d8ffeb':'#f1deb3',[hand,tip],1);
    line(c,'#8f7888',[edge,flat],1);
    if(hypot(tip[0]-hand[0],tip[1]-hand[1])>=2)px(c,'#fff1cc',tip[0],tip[1]);
    px(c,'#7f5753',hand[0],hand[1],1);
  }
  function heroFloor(c,p,b,motion){
    const x=unit(p.x),y=unit(p.y);
    const t=motion?(b.age||0):0;
    if(b.counter>0){
      const mm=motion?0:.1;
      for(let i=0;i<4;i++)line(c,'#77c1c3',arc(x,y+1,12+mm,i*PI*.5+t*.18,i*PI*.5+t*.18+.49,.36),1);
    }else if(b.dash&&!motion) line(c,'#aecfd6',arc(x,y,10,-.1,TAU-.1,.41,18),1);
  }
  function hero(c,p,b,s){
    if(s.mode==='dead'){
      c.save();c.scale(T,T);const x=unit(p.x),y=unit(p.y);
      ellipse(c,'#161221',x,y,15,4);
      poly(c,'#2a2934',rel(x,y,[[-13,-1],[-12,-5],[-6,-7],[-2,-6],[2,-8],[6,-8],[8,-6],[12,-5],[14,-3],[12,-1],[9,0],[1,1],[-9,1]]));
      poly(c,'#677261',rel(x,y,[[-7,-6],[-3,-7],[0,-5],[1,-1],[-2,0],[-7,-1],[-9,-4]]));
      poly(c,'#826147',rel(x,y,[[-12,-6],[-9,-7],[-8,-5],[-9,-2],[-12,-2],[-14,-3]]));
      line(c,'#875d54',rel(x,y,[[7,-6],[9,-4],[11,-4],[13,-3]]));
      px(c,'#b7b28f',x+2,y-6,2);c.restore();
      return;
    }
    let actor=p;
    if(s.motion&&b.attack){
      const a=b.attack,phase=a.age-a.windup;
      const step=phase<0?PI*2-.25:min(TAU-.1,PI*(.9+a.combo*.32));
      actor={...p,moving:true,gaitFrame:null,poseFrame:1+(floor(step/(PI/2))&3),facing:a.angle};
    }else if(s.motion&&b.dash){
      actor={...p,moving:true,gaitFrame:null,poseFrame:2};
    }
    window.PixelActors?.draw(c,actor,{...s,phase:'arena',plantedAt:null},s.time);
    c.save();c.scale(T,T);
    heroKnife(c,p,b,s.motion);
    if(oldest(b.hitAge)&&b.hitAge<.12){
      const x=unit(p.x),y=unit(p.y)-23;
      line(c,'#f39788',[[x-5,y+5],[x-4,y],[x,y-3]],1);
      px(c,'#ffd3b1',x-3,y-1,1);
    }
    c.restore();
  }
  const dust=Array.from({length:78},(_,j)=>[hash(j,33,45),hash(j,71,55),hash(j,51,59)]);
  function roomDust(c,b,room,motion) {
    if(!motion)return;
    const {x,y,w,h}=room,t=b.age;
    for(let j=0;j<dust.length;j++){
      const [a,d,r]=dust[j];
      if(r<.25)continue;
      const phase=t*.51+r*71;
      const rx=x-10+a*(w+20)+sin(phase)*5,ry=y-20+d*(h+43)+cos(phase*.6)*4;
      if(sin(phase)>.64)px(c,j%6===0?'#976951':'#594b66',rx,ry,1,1);
    }
  }
  // Suspended iron bell with split armour and a resonating crystal.
  function warden(c,e,t,motion){
    const rage=e.hp<=e.maxHp/2,open=e.state==='recovery',wind=e.state==='windup';
    const hot=open?'#92fffe':rage?'#ff5257':'#ffc168';
    const edge=rage?'#ce6557':'#929cba', steel=rage?'#6f3542':'#46455f';
    const lift=wind?round(8*e.phaseAge/e.phaseDuration):open?-5:round(2*sin(t*4));
    c.save();c.translate(unit(e.x),unit(e.y));
    ellipse(c,'#100d21',0,1,24,7);
    if(!e.hp){
      for(let j=-4;j<=4;j++)px(c,j%2?edge:steel,j*5,j%3-3,4,4);
      c.restore();return;
    }
    c.translate(0,-lift);
    for(const side of [-1,1]){
      c.save();c.scale(side,1);
      const plate=(color,a)=>poly(c,color,a);
      // Notched horns, pauldron, suspended gauntlet.
      plate('#110e21',[[0,0],[16,-6],[19,-24],[28,-27],[25,-41],[13,-38],[19,-56],[6,-43],[0,-44]]);
      plate(steel,[[5,-36],[17,-52],[12,-37],[20,-34],[12,-12],[4,-5]]);
      line(c,edge,[[5,-36],[16,-51],[11,-36]],2);
      plate('#242036',[[1,-6],[13,-27],[25,-36],[21,-16],[12,-3]]);
      for(let j=0;j<3;j++){
        const y=-24+j*6;
        line(c,edge,[[2,y+5],[12,y],[15,y-4]],2);
        line(c,steel,[[3,y+6],[13,y+1]],2);
      }
      c.save();c.translate(open?6:0,wind?-4:0);
      plate('#171126',[[12,-35],[26,-43],[34,-25],[28,-19],[33,-8],[22,-3],[17,-15],[19,-23],[13,-23]]);
      plate(steel,[[13,-34],[25,-41],[32,-26],[23,-23],[15,-26]]);
      plate(edge,[[14,-34],[25,-41],[29,-32],[24,-36],[18,-31]]);
      line(c,hot,[[19,-28],[25,-30],[30,-28]]);
      plate(steel,[[20,-19],[27,-21],[31,-10],[24,-6]]);
      for(let j=0;j<3;j++)line(c,edge,[[22+j*3,-12],[24+j*3,-5-j]],2);
      c.restore();c.restore();
    }
    poly(c,'#161328',[[0,-46],[11,-36],[6,-26],[0,-22],[-7,-26],[-11,-36]]);
    line(c,edge,[[-10,-36],[0,-44],[10,-36]],2);
    line(c,hot,[[-7,-34],[0,-32],[7,-34]],2);
    const r=open?9:5;
    ellipse(c,hot+'35',0,-16,r*2,r*2);
    poly(c,hot,[[0,-16-r],[r-1,-16],[0,-16+r],[1-r,-16]]);
    px(c,'#fffada',-1,-19,3,6);
    if(oldest(e.hitAge)&&e.hitAge<.12)line(c,'#ffffff',[[-13,-11],[13,-29]],2);
    c.restore();
  }
  function station(c,b,t){
    const boss=b.stage==='boss',x=300,y=182,ink=boss?'#cf6551':'#5ac6d5';
    px(c,boss?'#430b233b':'#003f573d',0,0,W,H);
    for(const r of [68,74,81]){
      line(c,ink+'73',arc(x,y,r,0,TAU,.82,80));
    }
    for(let i=0;i<12;i++){
      const a=i*PI/6;
      line(c,ink,[[x+cos(a)*68,y+sin(a)*56],[x+cos(a)*81,y+sin(a)*66]],2);
      const u=x+cos(a)*74,v=y+sin(a)*61;
      ellipse(c,'#101427',u,v,4,4);ellipse(c,ink,u,v,2,2);
    }
    if(b.stage!=='relay')return;
    const bx=unit(b.beacon.x),by=unit(b.beacon.y);
    line(c,'#151326',[[175,215],[230,215],[267,190],[337,190],[bx,by]],4);
    line(c,'#d99b42',[[175,215],[230,215],[267,190],[337,190],[bx,by]]);
    for(let j=0;j<3;j++)ellipse(c,'#fff48d24',bx,by,24-j*5,12-j*2);
    px(c,'#100e1e',bx-10,by-17,20,19);px(c,'#d39438',bx-8,by-15,16,14);
    px(c,'#2b1f26',bx-6,by-12,12,6);px(c,'#ffe295',bx-7,by-30,1,15);
    px(c,'#fff9b2',bx-4,by-10,6,2);
    const h=by-28+round(2*sin(t*4));
    line(c,'#ffec92',[[bx-5,h-5],[bx,h],[bx+5,h-5]],2);
  }
  // Cache structural pixels. Only water, chains, motes and signals move.
  let zoneKey,zoneLayer;
  function buildZone(stage){
    const layer=canvas(),c=layer.getContext('2d');
    const deep=['heart','voice','home'].includes(stage), water=stage==='flood',rust=['belfry','lift','forge'].includes(stage);
    const accent=deep?'#ef72c4':water?'#5ed2da':rust?'#f9b568':'#89caff';
    px(c,deep?'#100a23':water?'#051828':'#090e1b',0,0,W,H);
    for(let i=0;i<700;i++){
      const x=hash(i,10)*W,y=hash(i,13)*H;
      if(deep){
        px(c,i%17?accent+'4d':'#fff1c4',x,y,1,1);
        if(i%30===0)line(c,'#472347',[[x,y],[x+10,y-18],[x+30,y-25]],1);
      }else px(c,i%2?'#27304447':'#131e32',x,y,6+hash(i,14)*20,water?2:10);
    }
    for(const side of [-1,1]){
      c.save();c.translate(300,0);c.scale(side,1);
      if(deep){
        for(let i=0;i<14;i++){
          const x=135+hash(i,4)*92,y=hash(i,42)*355;
          poly(c,'#2d173c',[[x,y],[x+16,y-26],[x+8,y+12],[x-8,y+25]]);
          line(c,'#894174',[[x-8,y+25],[x,y],[x+16,y-26]]);
        }
      }else if(rust){
        for(let x=136;x<230;x+=44){
          px(c,'#242333',x,0,14,355);px(c,'#52404a',x+2,0,2,355);
          for(let y=0;y<355;y+=35){
            line(c,'#332c37',[[x+10,y],[x+47,y+35]],6);
            px(c,'#151326',x,y,14,7);px(c,'#a46043',x+3,y+1,2,2);
          }
        }
      }else{
        for(let y=4;y<355;y+=58){
          px(c,'#11192b',135,y,42,55);px(c,'#37405c',135,y,44,3);
          if(!water)for(let k=0;k<3;k++){
            px(c,'#080e20',139,y+7+k*15,34,13);
            for(let j=0;j<8;j++)px(c,['#696084','#48587a','#995660','#917754'][floor(hash(y+j,k)*4)],140+j*4,y+11+k*15,3,9);
          }
          else {px(c,'#30425a',139,y+3,18,53);px(c,'#192738',143,y+5,9,47);}
        }
      }
      c.restore();
    }
    px(c,'#060915',166,82,268,210);
    px(c,accent+'66',172,87,256,194);
    for(let j=0;j<12;j++)for(let i=0;i<16;i++){
      const x=175+i*15.65,y=90+j*15.65,v=hash(i,j);
      px(c,deep?'#231630':water?'#0c2434':rust?'#24202c':'#152237',x,y,16,16);
      px(c,[deep?'#362043':water?'#123348':rust?'#352e36':'#253049',deep?'#30193e':water?'#133c50':rust?'#302936':'#202b45'][+(v>.5)],x,y,15,15);
      px(c,'#fffada22',x+1,y+1,1,1);
      if(v<.26)line(c,'#0e102650',[[x,y+3],[x+4,y+8],[x+7,y+6],[x+12,y+15]]);
    }
    if(stage==='lift'){
      for(const x of [190,400]){
        px(c,'#131622',x,90,10,188);
        for(let y=92;y<276;y+=9)line(c,'#98613f',[[x+1,y+5],[x+8,y]],3);
      }
    }else if(!water){
      const n=deep?8:stage==='belfry'?12:4;
      for(let i=0;i<n;i++){
        const a=i*TAU/n+PI/4;
        const point=(r,off=0)=>[300+cos(a+off)*r,184+sin(a+off)*r];
        line(c,accent+'52',[point(81,-PI/n),point(81,PI/n),point(46),point(81,-PI/n)]);
        line(c,accent+'39',[point(67,-PI/n),point(67,PI/n)]);
      }
      for(const r of [40,43,85])line(c,accent+'52',arc(300,184,r,0,TAU,1,80));
    }
    for(const y of [84,282])for(let x=173;x<425;x+=21){
      px(c,'#413e54',x,y-2,19,4);px(c,x%3===0?accent:'#8b7381',x+3,y-1,12,1);
    }
    return layer;
  }
  function drawZone(c,b,t){
    if(zoneKey!==b.stage){zoneKey=b.stage;zoneLayer=buildZone(zoneKey);}
    c.drawImage(zoneLayer,0,0);
    if(b.stage==='flood'){
      for(let i=0;i<170;i++){
        const x=170+hash(i,19)*250,y=90+hash(i,25)*188;
        px(c,'#73eefc38',x+5*sin(t+i),y,3+6*hash(i,20),1);
      }
    }else if(['lift','belfry'].includes(b.stage)){
      for(const x of [158,442])for(let i=-1;i<37;i++){
        const y=i*10+floor(t*19)%10;
        line(c,'#796058',[[x,y],[x-3,y+4],[x,y+10],[x+3,y+4],[x,y]]);
        px(c,'#c38b63',x,y,1,5);
      }
    }
    for(let j=0;j<36;j++)px(c,'#fff5ce80',170+hash(j,78)*260,278-(hash(j,90)*185+t*8)%185,1,1);
    for(const a of b.anchors||[]){
      const x=unit(a.x),y=unit(a.y),ink=a.lit?'#66ffde':'#ffe582';
      ellipse(c,ink+'30',x,y,19,15);
      line(c,ink,[[x-13,y],[x,y-13],[x+13,y],[x,y+13],[x-13,y]],2);
      if(a.lit)line(c,ink,[[x-5,y],[x-1,y+4],[x+6,y-5]],2);
      else {px(c,ink,x-1,y-6,3,8);px(c,ink,x-1,y+4,3,2);}
    }
    for(const h of b.hazards||[]){
      const x=unit(h.x),y=unit(h.y),r=h.r/T,q=h.age/h.delay;
      ellipse(c,'#eb385044',x,y,r,r);
      line(c,'#ffb19a',arc(x,y,r,0,TAU,1,40),2);
      line(c,'#fffbe6',arc(x,y,r*(1-q),0,TAU,1,36));
      for(const k of [-1,1])line(c,'#ffe8cd',[[x-6,y-6*k],[x+6,y+6*k]],2);
    }
  }
  function apparition(c,e,t){
    const eye=e.type==='eye', bell=e.type==='bell', enraged=e.hp<=e.maxHp/2;
    const glow=e.state==='recovery'?'#65ffff':e.state==='windup'?'#fff5a6':enraged?'#ff5368':eye?'#88faff':bell?'#ffad50':'#ff72bc';
    c.save();c.translate(unit(e.x),unit(e.y));
    ellipse(c,'#0c0b21bf',0,1,eye?11:25,eye?4:8);
    if(!e.hp){c.restore();return;}
    c.translate(0,round(sin(t*4)*2)-(eye?15:24));
    if(eye){
      for(const side of [-1,1]){
        c.save();c.scale(side,1);
        poly(c,'#111129',[[0,-11],[13,-4],[17,-10],[12,7],[0,13]]);
        line(c,'#958bd3',[[0,-10],[10,-3],[15,-7],[10,5],[0,10]],2);
        c.restore();
      }
      ellipse(c,glow,0,0,7,5);ellipse(c,'#191028',round(3*cos(e.angle)),round(2*sin(e.angle)),2,4);
      px(c,'#0c0b20',-12,-19,24,4);px(c,glow,-11,-18,22*e.hp/e.maxHp,2);
    }else if(bell){
      c.translate(0,e.state==='strike'?9:0);
      for(const s of [-1,1]){
        c.save();c.scale(s,1);
        line(c,'#997068',[[4,-19],[14,-32],[22,-26],[27,-5]],3);
        for(let j=0;j<5;j++)px(c,'#f8cb88',21+j, -25+j*5,4,2);
        poly(c,'#130e20',[[0,-24],[13,-20],[19,4],[26,12],[26,17],[0,20]]);
        poly(c,'#934b36',[[0,-21],[11,-17],[16,5],[23,13],[0,15]]);
        poly(c,'#d08142',[[2,-20],[8,-16],[11,4],[5,11]]);
        line(c,glow,[[0,14],[23,12]],2);
        line(c,'#4d2335',[[0,-14],[12,-12],[10,-5],[2,4],[7,10]],2);
        c.restore();
      }
      ellipse(c,'#21152b',0,17,21,4);ellipse(c,glow,round(sin(t*4)*7),18,5,6);
      poly(c,glow,[[0,-10],[6,-4],[0,4],[-6,-4]]);
    }else{
      const swing=e.state==='windup'?9:round(3*sin(t*4));
      for(const s of [-1,1]){
        c.save();c.scale(s,1);
        for(let j=0;j<4;j++){
          const y=-14+j*8,tip=40-j*4+swing;
          poly(c,'#140f29',[[4,y],[22,y-9],[tip,y-17],[22,y+6],[8,y+9]]);
          poly(c,j%2?'#725085':'#503b79',[[7,y],[21,y-6],[tip,y-17],[20,y+3]]);
          line(c,glow,[[10,y],[20,y-5],[tip-1,y-16]]);
        }
        c.restore();
      }
      poly(c,'#130d27',[[0,-34],[17,-7],[0,25],[-17,-7]]);
      poly(c,'#a63767',[[0,-27],[12,-6],[0,19],[-12,-6]]);
      poly(c,glow,[[0,-21],[8,-6],[0,13],[-8,-6]]);
      line(c,'#fff3da',[[0,-15],[-3,-6],[0,4]],2);
    }
    if(oldest(e.hitAge)&&e.hitAge<.11)line(c,'#fffada',[[-11,7],[13,-9]],2);
    c.restore();
  }
  function draw(target,s){
    const b=s.combat;if(!b?.room)return;
    if(!inkLayer){inkLayer=canvas();inkCtx=inkLayer.getContext('2d',{alpha:false});}
    const c=inkCtx;
    const room={x:unit(b.room.x),y:unit(b.room.y),w:b.room.w/T,h:b.room.h/T};
    const key=[room.x,room.y,room.w,room.h].join(',');
    if(boundsKey!==key||!backdrop){backdrop=create(room);boundsKey=key;}
    const motion=s.motion!==false,t=motion?f(b.age):0,p=s.player;
    c.save();c.setTransform(.5,0,0,.5,0,0);c.imageSmoothingEnabled=false;
    c.drawImage(backdrop.screen,0,0,W*T,H*T);
    c.scale(T,T);
    for(let j=0;j<backdrop.lights.length;j++){
      const a=backdrop.lights[j];
      a.k==='fire'?fire(c,a,j,t,motion):flood(c,a,j===1||j===2&&floor(t*18)%9===0||j===0&&floor(t*4)%19!==13);
    }
    roomDust(c,b,room,motion);
    if(b.location)drawZone(c,b,t);
    else if(b.stage && b.stage!=='victory')station(c,b,t);
    heroFloor(c,p,b,motion);
    for(const e of b.enemies)warning(c,e,motion);
    for(const e of b.effects)if(e.kind==='dash')evasion(c,e,p,motion);
    c.restore();c.setTransform(.5,0,0,.5,0,0);
    const entities=b.enemies.map(e=>[e.y,()=>{c.save();c.scale(T,T);if(['warden','heart','bell','eye'].includes(e.type)){
        if(p.y<e.y&&p.y>e.y-112&&abs(p.x-e.x)<72)c.globalAlpha=.55;
        if(e.type==='warden')warden(c,e,t,motion);
        else apparition(c,e,t);
      }
      else wolf(c,e,t,motion);
      c.restore();}]);
    const marked=b.enemies.find(enemy=>enemy.id===b.echoTarget);
    if(b.echo>0&&marked?.hp){
      const e=marked,a=t*3,d=68+sin(t*13)*15;
      const spirit={...e,type:'echo',r:15,state:'approach',hitAge:null,x:e.x+cos(a)*d,y:e.y+sin(a)*d,facing:a+PI};
      entities.push([spirit.y,()=>{
        c.save();c.scale(T,T);c.globalCompositeOperation='lighter';
        ellipse(c,'#1390bd',unit(spirit.x),unit(spirit.y)-6,17,10);
        c.translate(unit(spirit.x),unit(spirit.y));c.scale(.65,.65);
        c.globalAlpha=.72;
        apparition(c,{...spirit,x:0,y:0,type:'bell'},t);c.restore();
        if(b.ally){
          const ally={...spirit,x:2*e.x-spirit.x,y:2*e.y-spirit.y,facing:a,type:b.ally===1?'echo':'eye'};
          c.save();c.scale(T,T);c.globalCompositeOperation='lighter';
          if(b.ally===1)wolf(c,ally,t,motion);else apparition(c,ally,t);
          c.restore();
        }
      }]);
    }
    entities.push([p.y,()=>hero(c,p,b,s)]);entities.sort((a,b)=>a[0]-b[0]);for(const [,paint] of entities)paint();
    c.save();c.scale(T,T);
    // VFX stay above animated bodies only when they convey an actual engine
    // event. The low-motion cues retain cause and target but no particle swarm.
    for(const ef of b.effects){
      if(ef.kind==='pulse'){
        const x=unit(ef.x),y=unit(ef.y),q=motion?cap(ef.age/.32):.5;
        line(c,'#a5fff0',arc(x,y,69,0,TAU,1,60),2);
        line(c,'#65d6ff',arc(x,y,68*q,0,TAU,1,50),2);
      }
      if(ef.kind==='perfect')evasion(c,ef,p,motion);
      if(ef.kind==='slash')slash(c,ef,motion);
      if(ef.kind==='hit'||ef.kind==='hurt')hurtFlashes(c,ef,motion);
      if(ef.kind==='down'&&motion){
        const q=cap(ef.age/max(.01,ef.duration)), r=5+q*18, x=unit(ef.x),y=unit(ef.y);
        c.save();c.globalAlpha=cap(1-q);
        line(c,'#ad735f',arc(x,y,r,.3,3.8,.47),1);
        for(let j=0;j<6;j++){
          const a=j/6*TAU+q*.7;px(c,j%3===0?'#d69167':'#88546a',x+cos(a)*r,y+sin(a)*r*.59-2,1,1);
        }
        c.restore();
      }
    }
    c.restore();
    target.save();target.imageSmoothingEnabled=false;target.drawImage(inkLayer,0,0,W*T,H*T);target.restore();
  }
  window.CombatArt=Object.freeze({draw,ready:Promise.resolve(true),pixelScale:T});
})();
