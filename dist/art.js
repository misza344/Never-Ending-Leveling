/*
 * Ostatni sygnał · Galeria odpraw. Original 600×355 scene, 2 world units per
 * texel. A tile is palette-indexed in spirit: everything shown is drawn with
 * pixel rectangles (including diagonals), no samples from outside this game.
 * Plates are built once; every authored prop can be moved without repainting.
 */
(() => {
  'use strict';
  const W=600,H=355,T=2;
  const {sin,cos,min,max,abs,round,floor,hypot}=Math;
  const wrap = (i,n)=>((i%n)+n)%n;
  const clamp=(n,m,M)=>max(m,min(n,M));
  const ease=n=>{let t=clamp(n,0,1);return t*t*(3-2*t);};
  const seed = (x,y,z=0)=> {
    let n=(Math.imul(x,80283)^Math.imul(y,75829)^Math.imul(z+7,215269))>>>0;
    n = Math.imul(n^(n>>>16),0x7feb352d);n=Math.imul(n^(n>>>15),0x846ca68b);
    return ((n^(n>>>16))>>>0)/4294967296;
  };
  const top = [[22,220],[28,213],[60,208],[70,194],[101,185],[166,185],[177,176],[201,176],[210,160],[223,147],[250,147],[270,143],[332,144],[351,136],[383,135],[412,119],[454,115],[480,108],[486,102],[512,97],[569,94],[587,99],[592,108]];
  const bottom = [[22,282],[42,290],[69,289],[81,288],[114,288],[133,296],[153,295],[170,286],[196,283],[209,278],[241,279],[252,262],[269,255],[299,250],[317,253],[345,246],[356,240],[373,228],[397,230],[412,225],[431,232],[451,224],[462,217],[488,220],[506,225],[526,211],[555,199],[574,196],[588,192],[592,186]];
  const broad = [...top,...bottom.slice().reverse()];
  const pits=[
    [[432,218],[443,221],[456,216],[470,213],[478,217],[490,219],[504,226],[512,235],[526,244],[561,250],[563,270],[533,275],[511,266],[489,256],[478,246],[463,242],[453,239],[442,235],[433,227]],
    [[25,287],[50,290],[72,285],[93,292],[124,297],[117,301],[83,307],[64,306],[48,312],[23,307]]
  ];
  const lamps = [
    {x:116,y:184,k:'bracket',r:57}, {x:208,y:152,k:'pedestal',r:40},
    {x:252,y:147,k:'bracket',r:59}, {x:335,y:143,k:'pedestal',r:46},
    {x:426,y:128,k:'bracket',r:59}, {x:492,y:126,k:'pedestal',r:42},
    {x:550,y:96,k:'bracket',r:50}, {x:489,y:240,k:'post',r:28}
  ];
  const cold = [[28,234,64],[77,279,24],[310,247,38],[477,225,41],[549,192,32],[390,141,25]];
  const paving = [
    ['#1e1a2a','#2e2a41','#383247','#454056'],
    ['#201b2b','#373047','#40394d','#4c4359'],
    ['#221e2e','#322b3f','#3a3448','#484053'],
    ['#211c2b','#3a3042','#43364a','#514457'],
    ['#221d30','#302a44','#3c3650','#48415e'],
    ['#211e2c','#353044','#423b50','#53485c'],
    ['#211e2c','#332d3f','#42374d','#4f4258'],
    ['#251c2c','#382d42','#47374b','#57455a'],
    ['#1e1c2a','#302d46','#3a374d','#454260']
  ];
  let plate;
  function px(c,color,x,y,w=1,h=1) {
    if(w<=0||h<=0)return;c.fillStyle=color;c.fillRect(round(x),round(y),round(w),round(h));
  }
  function poly(c,color,a) {
    if(a.length<3)return;
    const y0=max(-32,round(min(...a.map(v=>v[1])))),y1=min(H+64,round(max(...a.map(v=>v[1]))));
    c.fillStyle=color;
    for(let y=y0;y<y1;y++) {
      const row=[];
      for(let i=0,j=a.length-1;i<a.length;j=i++) {
        const [ax,ay]=a[j],[bx,by]=a[i],t=y+.5;
        if(t>=min(ay,by)&&t<max(ay,by))row.push(round(ax+(bx-ax)*(t-ay)/(by-ay)));
      }
      row.sort((a,b)=>a-b);
      for(let i=0;i<row.length;i+=2)c.fillRect(row[i],y,max(0,row[i+1]-row[i]),1);
    }
  }
  function jag(c,color,a,w=1) {
    c.fillStyle=color;
    for(let i=1;i<a.length;i++){
      let x=round(a[i-1][0]),y=round(a[i-1][1]),ex=round(a[i][0]),ey=round(a[i][1]);
      const dx=abs(ex-x),dy=-abs(ey-y),sx=ex>x?1:-1,sy=ey>y?1:-1;
      let e=dx+dy;
      for(let t=0;t<4096;t++){
        c.fillRect(x-floor((w-1)/2),y-floor((w-1)/2),w,w);
        if(x===ex&&y===ey)break;
        const q=e*2;
        if(q>=dy){e+=dy;x+=sx;}if(q<=dx){e+=dx;y+=sy;}
      }
    }
  }
  const rel=(x,y,p)=>p.map(([dx,dy])=>[x+dx,y+dy]);
  function canvas() {const el=document.createElement('canvas');el.width=W;el.height=H;return el;}
  const rowOffset=(j,i)=>floor(seed(i,j,7)*5)-2;
  function brick(c,x,y,w,h,look,d=0){
    const upper=1+floor(seed(x,y,21)*3), slant=floor(seed(x,y,4)*2), deep=floor(seed(x,y,11)*2), scale=h>14?2:1;
    const [seam,mid,bright,rim]=look;
    const bounds=rel(x,y,[[0,upper],[slant+1,0],[w-4-deep,-1],[w-2,1],[w-1,h-4],[w-3-slant,h-1],[0,h],[0,upper]]);
    poly(c,seam,bounds);
    poly(c,mid,rel(x,y,[[1,upper],[slant+2,1],[w-4-deep,0],[w-3,2],[w-2,h-4],[w-4,h-1],[1,h-1]]));
    jag(c,bright,rel(x,y,[[1,upper+1],[slant+2,1],[w-4-deep,0]]));
    px(c,rim,x+slant+2,y,2+floor(seed(x,y,55)*5),1);
    if(w>=9){
      px(c,bright,x+3+floor(seed(x,y,73)*max(1,w-9)),y+3+floor(seed(x,y,17)*max(1,h-7)),1+floor(seed(x,y,20)*3),1);
      if(seed(x,y,14)>.49)px(c,seam,x+w-5-deep,y+3+floor(seed(x,y,32)*max(1,h-5)),1+scale,1);
      if(seed(x,y,22)>.81)jag(c,seam,rel(x,y,[[w-3,h-1],[w-6,h-3],[w-6,h-6],[w-9,h-7]]));
      else if(seed(x,y,23)>.76)jag(c,bright,rel(x,y,[[4,h-3],[7,h-4],[10,h-4]]));
    }
    if(d===1){
      jag(c,seam,rel(x,y,[[2,h-1],[w-3-slant,h-2],[w-2,h-4]]));
      if(seed(x,y,15)>.88){
        jag(c,'#514456',rel(x,y,[[slant+3,2],[slant+6,3],[slant+5,5]]));
      }
    }
  }
  function floorTiles(c){
    px(c,'#211d31',0,0,W,H);
    for(let row=0;row<36;row++) {
      const y=row*10, offset=(row%2)*8;
      for(let col=-1;col<39;col++){
        const x=col*16+offset+rowOffset(row,col), y2=y+round((seed(col,row,3)-.5)*2);
        // Changing cut and weave by room makes a walkable zone distinguishable
        // without tinting the ground to look like a videogame outline.
        const cell=paving[floor(seed(col,row,9)*paving.length)];
        const oldSpan=(x<178&&x>31)||(x>360&&x<526);
        const w=(oldSpan?16:15)+floor(seed(x,y,2)*2);
        brick(c,x,y2,w,oldSpan?10:9,cell);
      }
    }
    for(let j=0;j<800;j++){
      const x=floor(seed(j,74,9)*598),y=floor(seed(j,23,11)*355);
      px(c,['#51465c','#4d3e51','#221b2c','#262133'][j%4],x,y,1+(j%8===1?2:0),1);
      if(j%19===1)px(c,'#5d4c61',x+2,y-1);
    }
  }
  function slabInset(c,x,y,w,h,kind){
    const a=rel(x,y,[[0,0],[w-3,0],[w,3],[w+7,h-5],[w+3,h],[3,h],[-5,6]]);
    poly(c,'#1c1929',a);
    jag(c,'#6b5961',[a[0],a[1],a[2]],2);
    jag(c,'#4e4656',[a[2],a[3],a[4],a[5],a[6]],1);
    const inA=rel(x+3,y+3,[[0,0],[w-8,0],[w-4,2],[w+1,h-10],[w-3,h-6],[-1,h-6],[-4,3]]);
    poly(c,kind===1?'#302839':'#28243b',inA);
    jag(c,'#37304a',[inA[0],inA[1],inA[2],inA[3],inA[4],inA[5],inA[6],inA[0]],1);
    for(let j=0;j<h-9;j+=5){
      const k=j/5, ly=y+5+j, base=x+round(j*.13)-floor(seed(x,j,5)*3);
      if(kind===1){
        jag(c,k%2?'#3e3044':'#573e4a',[[base,ly],[base+w-9,ly]],1);
        for(let l=0;l<w-12;l+=5) if(seed(l,ly,12)>.37) px(c,k%2?'#352b41':'#3c2c41',base+2+l,ly+2,1,1);
      }else {
        for(let l=0;l<w-12;l+=9)if(seed(l,ly,13)>.53) jag(c,'#352f4c',[[base+l,ly+2],[base+l+4,ly]],1);
      }
    }
  }
  function clefts(c,coords,base,glint){
    for(let i=0;i<coords.length-1;i++){
      const [x,y]=coords[i],[xx,yy]=coords[i+1];
      jag(c,base,[[x,y],[xx,yy]],i%4===0?2:1);
      if(i%3===0)jag(c,glint,[[x+1,y+1],[xx+1,yy+1]],1);
    }
  }
  function seam(c,a,b,width,color,wear){
    const dx=b[0]-a[0],dy=b[1]-a[1],n=hypot(dx,dy),nx=-dy/n,ny=dx/n;
    for(let q=0;q<n;q+=2){
      const x=a[0]+dx*q/n,y=a[1]+dy*q/n;
      if(seed(round(x),round(y),4)>wear)jag(c,color,[[x,y],[x+nx*width,y+ny*width]],1);
    }
  }
  function border(c,pts,under=false){
    for(let i=1;i<pts.length;i++){
      const [x,y]=pts[i-1],[xx,yy]=pts[i];const extra=under?+1:-1;
      jag(c,'#0c0a18',[[x,y+extra],[xx,yy+extra]],2);
      seam(c,[x,y],[xx,yy],1,under?'#696075':'#56415a',.26);
      if(under)seam(c,[x,y-2],[xx,yy-2],1,'#443a4a',.58);
    }
  }
  function stoneFaces(c,outline,back=true){
    const faceL=back?33:15;
    for(let j=0;j<outline.length-1;j++){
      const [x,y]=outline[j],[xx,yy]=outline[j+1];
      const h=back?round(faceL+10*seed(x,y,j)):round(faceL+11*seed(x,y,j));
      const depth=back?-h:h;
      // Fractured, near-vertical slate under the lip of the walkway.
      const surface=[[x,y],[xx,yy],[xx+(back?-1:3),yy+depth+2],[x+(back?-1:3),y+depth]];
      poly(c,back?(j%3?'#1e192c':'#231a31'):(j%3?'#110f20':'#181229'),surface);
      for(let a=1;a<abs(xx-x);a+=4){
        const sx=x+a,v=y+(yy-y)*a/(xx-x);
        if(back&&a%9!==1)continue;
        if(seed(sx,j,12)<.24)continue;
        const sy=v+(back?-5:2)+seed(sx,y,21)*4;
        const sh=abs(depth)*(.35+seed(sx,v|0,11)*.6);
        const rc=x>=234&&x<=400?'#383044':'#2e263c';
        poly(c,back?(a%3?rc:'#282236'):(a%3?'#1d172e':'#271d36'),[[sx,sy],[sx+2,sy+(back?-3:3)],[sx+2,sy+(back?-sh:sh)],[sx-1,sy+(back?-sh*.6:sh*.6)]]);
      }
      for(let r=1;r<5;r++) {
        if(!back&&r>2)continue;
        const py=(back?-1:1)*r*(back?7:4);
        const dark=back?'#120f20':'#0e0b19';
        const bright=back?'#3c2c46':'#291930';
        const samples=round((xx-x)/11);
        for(let i=0;i<samples+1;i++){
          const a=i/max(1,samples+1), b=(i+.8)/max(1,samples+1);
          const ax=x+(xx-x)*a,bx=x+(xx-x)*b;
          if(seed(ax|0,r,j)>.17)jag(c,dark,[[ax,y+(yy-y)*a+py],[bx,y+(yy-y)*b+py]],1);
          if(seed(bx|0,r,j)>.53)jag(c,bright,[[ax+2,y+(yy-y)*a+py+1],[bx,y+(yy-y)*b+py+1]],1);
        }
      }
      if(back){
        const lineBase=[x,y+depth],lineEnd=[xx,yy+depth+2];
        jag(c,'#30253b',[lineBase,lineEnd],2);
        seam(c,lineBase,lineEnd,2,'#483750',.5);
      }
    }
  }
  function shadow(c,x,y,w,h,op=1){
    const a=[[x-w*.59,y],[x+w*.36,y-h*.73],[x+w,y+h*.89],[x+w*.57,y+h*1.13],[x-w*.07,y+h]];
    c.save();c.globalAlpha=.72*op;poly(c,'#080612',a);c.restore();
  }
  function rock(c,x,y,w,h,v=0){
    const a=[[x-w*.54,y-1],[x-w*.48,y-h*.53],[x-w*.27,y-h*.78],[x-w*.1,y-h],[x+w*.34,y-h*.87],[x+w*.53,y-h*.39],[x+w*.42,y],[x-.2,y+2]];
    const pal=v===1?['#1a1730','#27223e','#362f52','#493862']:
        v===2?['#33212e','#3d2939','#4f3541','#705152']:
        ['#151423','#242139','#332b45','#4b405e'];
    if(w>12)shadow(c,x,y,w,round(w*.15),.53);
    poly(c,pal[0],a);
    poly(c,pal[1],[a[0],a[1],a[3],a[4],[x+w*.1,y-h*.55],[x+w*.12,y-h*.03],a[7]]);
    poly(c,pal[2],[a[1],a[2],a[3],a[4],[x+w*.16,y-h*.61],[x-w*.17,y-h*.55]]);
    if(w>7){
      jag(c,pal[3],[a[2],a[3],a[4]],1);
      jag(c,pal[0],[[x-w*.36,y-h*.43],[x-w*.13,y-h*.55],[x+w*.06,y-h*.56]],1);
      jag(c,pal[1],[[x+w*.21,y-h*.29],[x+w*.36,y-h*.4],[x+w*.46,y-h*.37]],1);
    }
  }
  function chip(c,x,y,w,h=2){
    poly(c,'#180f22',rel(x,y,[[0,0],[w,-1],[w+1,h],[2,h+1]]));
    jag(c,'#544755',rel(x,y,[[1,0],[w-1,-1]]));
  }
  function rebar(c,x,y,flip=1,snapped=true){
    for(let k=0;k<3;k++){
      const t=k*3;
      jag(c,'#151326',rel(x,y,[[t,0],[t+1,-7-k],[t+flip*3,-12-k],[t+flip*(snapped?2:7),-15-k]]),2);
      jag(c,'#523d43',rel(x,y,[[t,0],[t+1,-7-k],[t+flip*3,-12-k],[t+flip*(snapped?2:7),-15-k]]));
      if(k===1)px(c,'#8e624f',x+t+1,y-7-k);
    }
  }
  function column(c,x,y,h,w=18,left=false){
    shadow(c,x,y,w+1,5.4);
    poly(c,'#121020',rel(x,y,[[-w*.53,-1],[-w*.54,-6],[-w*.38,-9],[-w*.38,-h],[w*.31,-h-1],[w*.46,-h+2],[w*.43,-9],[w*.63,-6],[w*.51,0],[0,2]]));
    px(c,'#2c243b',x-w*.3,y-h+1,w*.62,h-8);
    px(c,'#443650',x-w*.34,y-h+1,w*.14,h-8);
    px(c,'#292035',x+w*.23,y-h+2,w*.16,h-9);
    px(c,'#524057',x-w*.35,y-h+1,round(w*.58),2);
    const rings=[-h+2,-h+8,-10,-6,-2];
    for(const dy of rings){
      const falseWidth=(dy===-6||dy===-2)?w+1:w-1;
      const cp=(dy===-h+8||dy===-10)?'#594055':'#43334a';
      poly(c,'#170f22',rel(x,y,[[-falseWidth*.53,dy],[falseWidth*.42,dy-1],[falseWidth*.54,dy+1],[falseWidth*.49,dy+3],[-falseWidth*.48,dy+3]]));
      px(c,cp,x-falseWidth*.45,y+dy,falseWidth-2,1);
      px(c,'#6c5266',x-falseWidth*.35,y+dy,falseWidth*.32,1);
    }
    for(let j=-h+13;j<-11;j+=4){
      if(seed(x,j,83)>.31)px(c,left?'#554057':'#46334c',x-w*.23,y+j,2,2);
      if(seed(x,j,9)>.52)px(c,'#241c2f',x+w*.15,y+j+2,1,1);
      if(seed(x,j,27)>.84)jag(c,'#635166',rel(x,y,[[1,j],[-1,j+1],[-2,j+3]]));
    }
    for(const dx of [-4,3]){px(c,'#141020',x+dx,y-6,1,1);px(c,'#6b5264',x+dx,y-7,1,1);}
  }
  function rails(c,pts,damaged=false){
    let last;
    for(let i=0;i<pts.length;i++){
      const [x,y]=pts[i];const k=damaged?(i===2?10:0):0;
      if(last){
        if(!k)for(const level of [0,5]){
          const a=[last[0],last[1]-14+level],b=[x,y-14+level];
          jag(c,'#100c1e',[a,b],3);
          jag(c,level===0?'#6c5659':'#4b394e',[a,b],2);
          seam(c,[a[0],a[1]-1],[b[0],b[1]-1],1,'#92706a',.41);
        }
        else jag(c,'#705466',[[last[0],last[1]-14],[last[0]+7,last[1]-13],[last[0]+11,last[1]-9]],2);
      }
      shadow(c,x,y,4,2.2,.51);
      px(c,'#120d1d',x-1,y-16+k,4,16-k);
      px(c,'#614951',x,y-16+k,1,14-k);
      px(c,'#938078',x-1,y-17+k,3);px(c,'#71606a',x-2,y-1,6);
      last=[x,y];
    }
  }
  function hanging(c,x,y,tall=34,twist=0,w=3){
    for(let j=0;j<tall;j+=3){
      const u=j/tall,s=x+round(twist*sin(u*Math.PI*.85));
      if(j%6===0){
        px(c,'#141023',s-1,y+j,w+2,3);
        px(c,'#695567',s,y+j,w,1);
        px(c,'#403245',s,y+j+1,1,2);
        px(c,'#3b2b42',s+w-1,y+j+1,1,1);
      }else px(c,'#3d3044',s+floor(w/2),y+j,1,3);
    }
  }
  function cable(c,pts,accent='#936a4e'){
    const coarse = pts.map(q=>q.map(round));
    jag(c,'#0c0919',coarse.map(([x,y])=>[x+1,y+1]),3);
    jag(c,'#1b1426',coarse,3);
    jag(c,accent,coarse,1);
    for(let j=1;j<coarse.length-1;j+=4){
      const [x,y]=coarse[j];px(c,'#21192b',x-2,y-1,4,3);
      px(c,'#74656f',x-2,y-1,3);px(c,'#4a4358',x+1,y,1,2);
    }
  }
  function circleCoil(c,x,y){
    poly(c,'#141021',rel(x,y,[[-9,-3],[-5,-6],[4,-6],[9,-3],[8,1],[3,4],[-6,3],[-9,0]]));
    jag(c,'#806146',rel(x,y,[[-9,-3],[-5,-5],[4,-5],[8,-3],[8,1],[3,3],[-4,3],[-8,1],[-8,-2],[-4,-3],[3,-3],[6,-1],[4,1],[-3,1],[-5,0],[-4,-1],[3,-1]]));
    px(c,'#cab181',x-4,y-5,6);px(c,'#9b7958',x-3,y+3,5);
  }
  function barrel(c,x,y,w=12,h=14,wet=false){
    shadow(c,x,y,w,3);
    const ap=rel(x,y,[[-w*.48,-2],[-w*.53,-h+2],[-w*.23,-h-1],[w*.21,-h-1],[w*.54,-h+1],[w*.46,-2],[w*.24,1],[-w*.25,1]]);
    poly(c,'#191020',ap);poly(c,'#46303a',rel(x,y,[[-w*.37,-2],[-w*.47,-h+2],[-w*.2,-h],[w*.19,-h],[w*.43,-h+1],[w*.41,-2],[w*.19,0],[-w*.2,0]]));
    for(let z=-w*.33;z<w*.34;z+=2)px(c,z%3>0?'#633e49':'#3f2a39',x+z,y-h+3,1,h-4);
    for(const v of [-h+3,-5]){
      jag(c,'#171222',rel(x,y,[[-w*.46,v],[-w*.21,v+1],[w*.21,v+1],[w*.46,v]]),2);
      jag(c,'#64506c',rel(x,y,[[-w*.46,v-1],[-w*.21,v],[w*.21,v],[w*.46,v-1]]));
    }
    poly(c,'#83636a',rel(x,y,[[-w*.44,-h+1],[-w*.17,-h-1],[w*.16,-h-1],[w*.45,-h+1],[w*.21,-h+2],[-w*.22,-h+2]]));
    jag(c,'#221525',rel(x,y,[[-w*.29,-h+1],[-w*.16,-h],[w*.17,-h],[w*.31,-h+1]]));
    if(wet)px(c,'#8568a6',x-2,y-h+1,4);
  }
  function crate(c,x,y,w=23,h=16){
    shadow(c,x,y,w,5.4);
    poly(c,'#151023',rel(x,y,[[-w*.53,-1],[-w*.53,-h+2],[-w*.36,-h-4],[w*.36,-h-4],[w*.53,-h+1],[w*.5,0],[-w*.1,2]]));
    poly(c,'#4a373a',rel(x,y,[[-w*.49,-h+2],[w*.5,-h+1],[w*.45,0],[-w*.11,1],[-w*.48,-2]]));
    poly(c,'#695343',rel(x,y,[[-w*.49,-h+2],[-w*.34,-h-3],[w*.33,-h-3],[w*.5,-h],[w*.33,-h+2]]));
    for(let j=3;j<h-2;j+=4){
      const y2=-h+j;jag(c,'#271b29',rel(x,y,[[-w*.46,y2],[w*.4,y2+1]]));
      for(let d=-floor(w*.35);d<w*.37;d+=3)if(seed(x+d,y+j,j)>.33)px(c,'#69534c',x+d,y+y2-1,1+(d%3===0?1:0));
    }
    for(const dx of [-w*.37,w*.3]){
      jag(c,'#252137',rel(x,y,[[dx+2,-h-2],[dx,-h+2],[dx,-2]]),3);
      jag(c,'#797080',rel(x,y,[[dx+2,-h-2],[dx,-h+2],[dx,-3]]),1);
      px(c,'#a49283',x+dx,y-h+1);
    }
    px(c,'#5b4439',x-2,y-h+5,5,3);
    px(c,'#b29a78',x-1,y-h+5,3);
  }
  function gate(c){
    const x=38,y=245;
    shadow(c,x+3,y+1,19,10,.94);
    // A fractured compression arch. No other doorway uses its turquoise split.
    const dark=rel(x,y,[[-31,18],[-33,0],[-34,-31],[-30,-63],[-24,-83],[-12,-91],[1,-88],[11,-81],[13,-66],[11,-47],[10,-12],[9,9],[-6,18]]);
    const mount=rel(x,y,[[-25,12],[-28,-12],[-29,-42],[-24,-64],[-20,-79],[-10,-85],[1,-83],[8,-79],[8,-63],[6,-46],[6,2],[4,10],[-5,14]]);
    const crack=rel(x,y,[[-14,6],[-18,-9],[-15,-24],[-17,-36],[-11,-47],[-12,-60],[-6,-76],[-1,-78],[1,-74],[-3,-63],[-1,-54],[-5,-40],[-3,-18],[-5,-11],[-3,5],[-5,10]]);
    poly(c,'#0e0e20',dark);
    poly(c,'#37334c',mount);
    poly(c,'#231d30',rel(x,y,[[-22,10],[-23,-24],[-25,-53],[-19,-74],[-13,-81],[-5,-84],[-3,-70],[-4,-30],[-5,11]]));
    const a=rel(x,y,[[-24,9],[-26,-13],[-27,-48],[-21,-75],[-13,-82],[-7,-82],[-3,-81],[4,-77],[6,-68],[5,-49],[5,-25],[7,-9],[5,11]]);
    jag(c,'#555166',a,2);
    jag(c,'#6f6578',a.slice(3,9));
    poly(c,'#121424',crack);
    jag(c,'#144056',crack,3);
    const spine=rel(x,y,[[-11,7],[-13,-8],[-13,-21],[-11,-31],[-13,-35],[-8,-49],[-12,-59],[-6,-73],[-3,-76]]);
    jag(c,'#3f7791',spine,4);jag(c,'#6dc1c0',spine,2);jag(c,'#adf0db',spine.slice(1,8));
    jag(c,'#2d5876',rel(x,y,[[-13,-32],[-20,-39],[-23,-37],[-26,-40]]));
    jag(c,'#497185',rel(x,y,[[-10,-55],[-20,-57],[-22,-64],[-27,-66]]));
    jag(c,'#4e8a9b',rel(x,y,[[-9,-10],[-3,-13],[1,-8],[4,-9],[8,-4]]));
    for(let i=0;i<33;i++){
      const dx=-23+floor(seed(i,21,12)*29),dy=-69+floor(seed(i,9,83)*76);
      if(dx>-17&&dx<-6)continue;
      px(c,i%3?'#6a5a73':'#252136',x+dx,y+dy,1+i%3,1);
    }
    for(const dy of [-68,-48,-26,-4]){
      jag(c,'#141021',rel(x,y,[[-25,dy],[-20,dy+2],[-17,dy+1]]));
      px(c,'#8a6e78',x-24,y+dy-2,2);
    }
    poly(c,'#36374f',rel(x,y,[[-22,9],[-12,14],[-4,12],[8,9],[14,12],[13,16],[-6,19],[-20,16]]));
    jag(c,'#705a73',rel(x,y,[[-21,9],[-12,14],[-4,12],[8,9],[13,13]]));
    rebar(c,x+8,y-51,1);rebar(c,x-31,y-25,1);
    // Damp outline at the threshold returns a little cyan without a large glow.
    clefts(c,rel(x,y,[[-12,17],[-2,17],[2,19],[15,17],[23,21],[32,22]]),'#192639','#437c84');
  }
  function buttress(c,x,y,variant=0){
    const h=48+(variant%3)*7;
    // Infill inside the column pair, built before the pillars cast shadows.
    const a=rel(x,y,[[-24,-2],[-25,-h+6],[-19,-h-3],[-13,-h-8],[-4,-h-10],[14,-h-9],[23,-h+5],[24,0]]);
    poly(c,'#1a1328',a);
    const wall = rel(x,y,[[-19,-3],[-20,-h+7],[-15,-h],[-8,-h-4],[8,-h-3],[18,-h+5],[19,-2]]);
    poly(c,variant===2?'#2f2235':'#261d30',wall);
    if(variant===0||variant===2){
      for(let i=0;i<6;i++)brick(c,x-15+(i%2)*2,y-h+5+i*7,30-(i%2)*3,7,
          ['#24172b','#382a39','#493346','#5f4052'],1);
      const ox=x+4,oy=y-h*.55;
      if(variant===0){
        poly(c,'#1a1326',rel(ox,oy,[[-7,-12],[3,-13],[8,-9],[9,10],[4,13],[-6,11]]));
        poly(c,'#54404c',rel(ox,oy,[[-6,-11],[3,-12],[7,-8],[7,10],[-5,10]]));
        px(c,'#3b2b3c',ox-4,oy-7,10,14);
        px(c,'#936d57',ox-5,oy-10,7);px(c,'#836451',ox-2,oy-6,5);
        for(let i=0;i<3;i++)px(c,'#251d2a',ox-3,oy-2+i*3,7);
      }else {
        // A weathered split-chevron emblem, specific to the rescue route.
        jag(c,'#2c1e31',rel(x,y,[[-12,-h*.83],[0,-h*.7],[13,-h*.83],[10,-h*.67],[1,-h*.51],[-7,-h*.62],[-12,-h*.83]]),3);
        jag(c,'#725366',rel(x,y,[[-10,-h*.82],[0,-h*.72],[11,-h*.83]]));
        jag(c,'#5d394b',rel(x,y,[[0,-h*.69],[0,-h*.31]]),2);
        for(const [dx,dy] of [[-6,-37],[2,-41],[7,-25],[-3,-18],[5,-15]])px(c,'#6b4556',x+dx,y+dy,2);
      }
    }else {
      poly(c,'#110e1c',rel(x,y,[[-14,-3],[-14,-h+9],[-10,-h+2],[0,-h-1],[10,-h+3],[14,-h+9],[15,-4]]));
      jag(c,'#533d54',rel(x,y,[[-13,-4],[-14,-h+9],[-10,-h+2],[0,-h-1],[10,-h+3],[14,-h+9],[15,-4]]),2);
      for(let d=-12;d<14;d+=4){
        px(c,'#372940',x+d,y-h+9,1,h-12);
        px(c,'#594758',x+d,y-h+10,1,2);
      }
      px(c,'#4a3447',x-13,y-12,27,2);
      hanging(c,x+2,y-h+1,h*.77,2,2);
    }
    column(c,x-21,y+2,h-2,12,true);column(c,x+21,y+2,h+1,13);
    const cap=rel(x,y,[[-29,-h-1],[-29,-h-7],[-23,-h-12],[-12,-h-13],[15,-h-12],[26,-h-8],[28,-h-2],[18,-h],[0,-h-2],[-20,-h]]);
    poly(c,'#20182c',cap);
    jag(c,'#56405b',cap.slice(1,7),2);
    jag(c,'#715773',cap.slice(2,5));
    jag(c,'#413047',cap.slice(6,10),2);
    for(let i=-21;i<23;i+=4)px(c,'#37283f',x+i,y-h-5+(i%2),2);
  }
  function brazier(c,b){
    const {x,y,k}=b, bracket=k==='bracket', h=bracket?13:k==='post'?17:18;
    shadow(c,x,y,bracket?7:10,3.8,.9);
    if(bracket){
      px(c,'#120d1b',x-4,y-h+5,9,15);
      px(c,'#422a39',x-3,y-h+6,7,13);px(c,'#77534c',x-3,y-h+7,2,10);
      jag(c,'#211624',rel(x,y,[[0,8],[4,3],[3,-7],[0,-11]]),3);
      jag(c,'#9b6853',rel(x,y,[[0,6],[3,2],[2,-7],[0,-10]]));
    }else {
      poly(c,'#18111f',rel(x,y,[[-6,0],[-7,-3],[-4,-7],[-4,-14],[4,-14],[5,-7],[8,-2],[6,1]]));
      poly(c,'#383047',rel(x,y,[[-6,-2],[-4,-5],[-3,-13],[3,-13],[3,-6],[6,-2],[5,0]]));
      jag(c,'#65546a',rel(x,y,[[-5,-2],[-3,-5],[-2,-13]]),1);
      px(c,'#322037',x-6,y+1,12);
      if(k==='post')px(c,'#8f5d53',x-1,y-10,2,4);
    }
    poly(c,'#201423',rel(x,y,[[-7,-h-1],[-8,-h-5],[-5,-h-7],[5,-h-7],[8,-h-5],[7,-h-1],[3,-h+2],[-4,-h+2]]));
    poly(c,'#58434b',rel(x,y,[[-6,-h-4],[-4,-h-5],[4,-h-5],[6,-h-4],[5,-h-2],[3,-h+1],[-4,-h+1]]));
    jag(c,'#9d7160',rel(x,y,[[-7,-h-4],[-4,-h-3],[5,-h-3],[7,-h-4]]));
    px(c,'#2c2029',x-4,y-h-5,8,2);
    if(!bracket){px(c,'#ad7458',x-5,y-h-4,2);px(c,'#6e585b',x+5,y-h-4,2);}
  }
  const fireFrames=[
    [[-4,-1],[-4,-5],[-3,-7],[-3,-11],[-1,-13],[-1,-17],[1,-15],[1,-11],[3,-9],[4,-6],[4,-2],[2,0],[-2,0]],
    [[-5,-2],[-5,-6],[-3,-7],[-2,-10],[-2,-13],[-3,-16],[-1,-17],[0,-14],[1,-11],[1,-8],[4,-5],[4,-1],[2,0],[-3,0]],
    [[-4,-1],[-5,-5],[-4,-8],[-2,-9],[-2,-12],[0,-13],[0,-16],[2,-14],[2,-10],[3,-8],[3,-6],[5,-3],[3,0],[-3,0]],
    [[-4,-1],[-5,-5],[-4,-8],[-1,-11],[-1,-16],[0,-20],[1,-15],[0,-13],[2,-9],[4,-7],[5,-3],[3,0],[-3,0]],
    [[-4,-1],[-4,-5],[-3,-7],[-1,-12],[1,-13],[2,-16],[3,-16],[2,-12],[3,-10],[2,-7],[4,-5],[4,-2],[2,0],[-3,0]],
    [[-4,-1],[-5,-5],[-3,-9],[-2,-9],[-3,-13],[-2,-17],[-1,-15],[0,-13],[1,-11],[3,-9],[3,-6],[4,-3],[3,0],[-2,0]]
  ];
  function fire(c,b,j,t,motion){
    const {x,y,k}=b, h=k==='bracket'?13:k==='post'?17:18, base=y-h-5;
    const frame=wrap(floor(t*9.5+j*3.4),6);
    const sm=k==='post'?0:1;
    px(c,'#e27036',x-3,base+1,7,2);
    px(c,'#ffb961',x-3,base,6,2);
    c.save();c.globalAlpha=.78;
    poly(c,'#892d31',rel(x,y-h-5,fireFrames[frame].map(([u,v])=>[u*1.35,v*1.13-1])));
    c.restore();
    poly(c,'#e15437',rel(x,base,fireFrames[frame]));
    poly(c,'#ff9b48',rel(x,base,[[-3,0],[-3,-5],[-2,-7],[-1,-11+frame%3],[1,-13+frame%2],[1,-7],[3,-4],[2,0]]));
    poly(c,'#ffcb71',rel(x,base,[[-2,-1],[-2,-4],[-1,-7],[1,-8],[1,-5],[3,-3],[2,0]]));
    px(c,'#fff0aa',x,base-3,1,3);
    px(c,'#ffd3a0',x-2,base,4,1);
    if(motion)for(let k2=0;k2<3+sm;k2++){
      const u=wrap(t*9+k2*16+j*11,34),p=seed(j,k2,35);
      const eX=x+(p-.5)*8+round(u*.12)*(p>.5?1:-1), eY=base-8-round(u*.7);
      if(u>20&&k2%2===0)continue;
      px(c,u>20?'#664044':u>13?'#aa4e3e':u>7?'#e67544':'#fdae72',eX,eY,1+(u<8?1:0));
    }
  }
  function crystals(c,x,y,q=1){
    const cr=[
      [[-4,0],[-9,-9],[-9,-14],[-6,-18],[-3,-14],[0,0]],
      [[-2,0],[-3,-11],[0,-29],[4,-22],[5,-9],[2,0]],
      [[4,0],[4,-4],[7,-13],[9,-14],[10,-10],[8,-2],[6,0]]];
    for(let j=0;j<cr.length;j++){
      const a=rel(x,y,cr[j].map(([xx,yy])=>[xx*q,yy*q]));
      poly(c,['#273057','#2a335d','#263655'][j],a);
      jag(c,['#3d4d74','#59658e','#3f5b87'][j],a.slice(0,5));
      poly(c,'#222449',[a[0],a[1],a[2],a[3],[x+(j===2?7:j===1?1:-5)*q,y]]);
      jag(c,'#66889c',[a[2],a[3]]);
      px(c,'#8caabb',a[2][0],a[2][1]+q,1,1);
    }
    for(let i=0;i<7;i++)chip(c,x-9+i*3,y+1+floor(seed(i,y,6)*3),1);
  }
  function reticle(c,x,y,t){
    const buff=t===0?0:round(sin(t*4.4));
    y+=buff;
    const a=rel(x,y,[[0,-5],[5,0],[0,5],[-5,0],[0,-5]]);
    poly(c,'#17101c',rel(x,y,[[0,-7],[7,0],[0,7],[-7,0]]));
    jag(c,'#ffbe74',a,1);jag(c,'#ffe1ac',a.slice(0,2),1);
    poly(c,'#ffbe74',rel(x,y,[[0,-2],[2,0],[0,2],[-2,0]]));
    jag(c,'#b17f60',rel(x,y,[[-2,8],[0,10],[2,8]]));
  }
  function socket(c,x,y){
    shadow(c,x,y,15,4,.85);
    const a=rel(x,y,[[-9,-2],[-4,-5],[6,-4],[10,-1],[8,3],[-6,4]]);
    poly(c,'#211a2d',a);jag(c,'#92747c',a.slice(0,4));jag(c,'#110d20',a.slice(2),1);
    const b=rel(x,y,[[-4,-2],[-2,-4],[2,-4],[4,-2],[2,0],[-2,0],[-4,-2]]);
    poly(c,'#161021',b);jag(c,'#c29b67',b,1);
    px(c,'#ebce8f',x-1,y-4,2);px(c,'#895846',x+6,y+1);px(c,'#be9571',x-6,y+1);
  }
  function yellow(c,x,y,yRise=1,hot=0){
    x=round(x);y=round(y);
    const tip=y-20*yRise;
    const p0=[x,y-3],p1=[x,tip+3],p2=[x-6,tip-3],p3=[x+5,tip-3];
    jag(c,'#190e19',[p0,p1,p2],4);jag(c,'#190e19',[p1,p3],4);
    jag(c,'#a9642e',[p0,p1,p2],3);jag(c,'#a9642e',[p1,p3],3);
    jag(c,'#ffb851',[[x,y-4],p1,p2],2);jag(c,'#ffb851',[p1,p3],2);
    if(yRise>.45){
      jag(c,hot>.07?'#fff5b7':'#ffe49a',[[x-5,tip-3],p1,[x+4,tip-3]]);
      px(c,'#ffdc7f',x-1,y-4,2,2);
      if(hot>.22){
        jag(c,'#ffdda0',[[x-11,tip+1],[x+10,tip+1]],1);
        jag(c,'#fff4c2',[[x,tip-10],[x,tip+12]]);
      }
    }
  }
  function bulkhead(c,open){
    // Four chained stanchions corresponding to the collision band. The rescue
    // team can fold back the two middle chains after the answer from the radio.
    const heights=[122,147,175,208];
    for(let j=0;j<heights.length-1;j++){
      if(open&&j>0)continue;
      const y=heights[j],yy=heights[j+1],x=416+j;
      for(let v=0;v<=yy-y;v+=3){
        const t=v/(yy-y), xx=x+round(1-3.1*sin(t*Math.PI)+t);
        if(v%6===0){
          px(c,'#181020',xx-2,y+v-12,5,4);
          px(c,'#604e65',xx-2,y+v-11,4,2);
          px(c,'#2c2031',xx-1,y+v-11,2,1);
        }else {px(c,'#362a40',xx,y+v-12,2,3);}
      }
    }
    for(let j=0;j<heights.length;j++){
      if(open&&j===2)continue;
      const x=416+j,y=heights[j];
      shadow(c,x,y,8,4,1);
      poly(c,'#151020',rel(x,y,[[-5,-2],[-3,-6],[-2,-20],[3,-21],[4,-6],[6,-2],[4,1],[-5,1]]));
      poly(c,'#4d3d4b',rel(x,y,[[-3,-2],[-2,-7],[-1,-19],[2,-20],[3,-5],[4,-2]]));
      for(let k=0;k<3;k++){
        jag(c,'#a77649',[[x-2,y-8-4*k],[x+2,y-10-4*k]],2);
        if(k===1)px(c,'#d7aa69',x-1,y-12,2);
      }
      px(c,'#938077',x-3,y-20,6);px(c,'#735669',x-3,y-3,6);
      if(j===1||j===2){
        px(c,'#2b1d2b',x-5,y-12,4,4);
        px(c,'#986342',x-5,y-11,3,2);
      }
    }
  }
  function serviceDoor(c,p,open,t){
    if(!p)return;
    const x=round(p.x/T),y=round(p.y/T);
    const top=y-24,bottom=y+17;
    const dim='#1a202d', amber=open?'#edb984':'#766150';
    // Three worn guide marks and a visibly slotted anti-slip threshold.
    for(let q=0;q<3;q++){
      const dx=-83+q*27, py=y+4+(q===0?1:0);
      jag(c,'#211823',rel(x+dx,py,[[-2,-4],[5,0],[-2,4]]),3);
      if(open){
        const edge=t===0?'#bd906a':(Math.floor(t*2)%3===q?'#ffe0aa':'#bd906a');
        jag(c,edge,rel(x+dx,py,[[-2,-4],[5,0],[-2,4]]));
      }
    }
    poly(c,'#161923',[[x-10,top],[x+7,top+3],[x+9,bottom-1],[x-9,bottom]]);
    poly(c,open?'#24383e':'#262b36',[[x-6,top+3],[x+5,top+5],[x+5,bottom-3],[x-6,bottom-4]]);
    for(let yy=top+7;yy<bottom-4;yy+=3){
      px(c,'#363443',x-5,yy,11);px(c,'#121723',x-3,yy+1,7);
    }
    jag(c,open?'#71aaa5':'#4a4956',[[x-5,top+5],[x-5,bottom-5]],1);
    jag(c,open?'#526c71':'#4a4956',[[x+3,top+5],[x+3,bottom-3]],1);
    if(!open)jag(c,'#463649',[[x+1,top+2],[x+3,bottom-4]],3);
    // Matching guide pillars leave the middle of the route completely visible.
    for(const yy of [top+2,bottom-2]){
      shadow(c,x+5,yy,9,3,.61);
      poly(c,dim,rel(x+2,yy,[[-6,1],[-5,-13],[-2,-18],[6,-18],[8,-12],[7,0],[2,2]]));
      px(c,'#424152',x-1,yy-13,6,10);
      px(c,'#6e6573',x-1,yy-13,2,8);
      jag(c,'#1b1c29',rel(x+2,yy,[[-2,-8],[4,-9],[5,-7]]),2);
      px(c,amber,x+1,yy-11,4,2);
      if(open){px(c,'#fff0b9',x+2,yy-11,1);px(c,'#836c5a',x-2,yy+3,7);}
    }
    const tone=open?'#6fa4a4':'#493c4b';
    jag(c,tone,[[x+5,top-14],[x+13,top-11],[x+15,top-7]]);
    px(c,amber,x+13,top-9,2,1);
  }
  function receiver(c,x,y,hot=0){
    shadow(c,x,y,15,4,.82);
    const a=rel(x,y,[[-10,-10],[-7,-12],[8,-12],[10,-9],[10,-1],[6,1],[-9,0]]);
    poly(c,'#151022',a);
    poly(c,'#483747',rel(x,y,[[-9,-9],[-6,-11],[7,-11],[9,-9],[9,-1],[5,0],[-8,-1]]));
    px(c,'#624d63',x-5,y-11,12);px(c,'#2b2034',x-8,y-8,10,7);
    for(let i=0;i<3;i++)px(c,'#15101e',x-7,y-7+i*2,7);
    px(c,'#8f7380',x+3,y-5,4,4);px(c,'#211a26',x+4,y-4,2,2);
    jag(c,'#1d1525',rel(x,y,[[6,-11],[8,-19],[9,-24]]),3);
    jag(c,'#9b8796',rel(x,y,[[6,-11],[8,-19],[9,-24]]),1);
    px(c,hot>.21?'#fff4b1':'#a66d46',x+4,y-8,hot>.29?3:2,2);
    px(c,'#be805a',x-9,y-7);px(c,'#483b4f',x+8,y-2);
  }
  function debris(c,polygon,near=false){
    for(let i=0;i<polygon.length-1;i++){
      const [x,y]=polygon[i],[xx,yy]=polygon[i+1];
      const n=floor(abs(xx-x)/3)+1;
      for(let j=0;j<n;j++){
        const s=(j+.33)/n,rx=x+(xx-x)*s,ry=y+(yy-y)*s;
        if(seed(i,j,41)<.37)continue;
        if(near){
          if(seed(i,j,47)<.79)chip(c,rx,ry+floor(seed(i,j,2)*4)-2,1+floor(seed(i,j,46)*3));
          else rock(c,rx,ry+3,4+seed(i,j,99)*6,3+seed(i,j,24)*4,j%3);
        }else{
          const wiggle=seed(i,j,12)<.69?-4:4, v=seed(i,j,46);
          if(v<.55)chip(c,rx,ry-1+wiggle,2+floor(v*6),1);
          else rock(c,rx,ry+wiggle,4+v*5,4+v*6,i%3);
        }
      }
    }
  }
  function stains(c){
    const wet=[
      [[65,231],[82,229],[87,232],[94,232],[100,236],[90,238],[86,245],[73,246],[69,242],[61,241]],
      [[131,238],[145,238],[150,241],[155,241],[152,244],[148,246],[149,249],[136,247],[126,248],[124,246]],
      [[270,170],[279,166],[293,169],[301,172],[305,173],[297,177],[278,180],[277,176],[271,175]],
      [[325,199],[341,197],[352,203],[348,207],[328,208],[317,205],[322,201]],
      [[475,175],[487,172],[497,175],[504,176],[497,181],[483,182],[476,180]]
    ];
    for(let j=0;j<wet.length;j++){
      const a=wet[j];
      poly(c,'#24263c',a);
      clefts(c,a,'#34314a','#4f4561');
      for(let n=0;n<11;n++){
        const ru=seed(n,j,5),xx=round(a[0][0]+(a[4][0]-a[0][0])*.68*ru),yy=round(a[1][1]+(a[6][1]-a[1][1])*.64*seed(n,j,9));
        if(n%4===0)px(c,'#5a526d',xx,yy,2+floor(ru*4));
        else if(n%3===0)px(c,'#3a3b54',xx,yy,2+floor(ru*8));
      }
    }
    const fractures=[
      [[67,265],[72,263],[79,265],[84,265],[90,271],[97,273],[104,273],[115,275],[128,273],[134,275],[136,282],[144,286],[154,288]],
      [[177,187],[176,194],[182,198],[187,198],[193,202],[192,207],[203,214],[206,216]],
      [[236,200],[243,200],[245,204],[254,206],[265,205],[271,208],[275,212],[281,212],[288,216],[306,219],[308,224],[320,227],[327,232]],
      [[331,173],[335,177],[339,177],[342,182],[348,185],[352,185],[356,189],[372,187],[375,190],[385,191],[388,194]],
      [[420,186],[426,184],[431,186],[437,185],[441,188],[445,188],[446,195],[454,199],[460,194],[466,195],[473,198]],
      [[529,117],[535,120],[538,123],[542,124],[547,123],[553,125],[554,130],[558,132],[572,133],[580,135]]
    ];
    for(const a of fractures)clefts(c,a,'#1a1526','#58485f');
  }
  function deepVoid(c){
    px(c,'#06050c',0,0,W,H);
    // Faint scaffolding and broken stone ledges at a lower depth than the
    // bridge. Keep true black open areas between groups, like ink on a page.
    const fragments=[
      [[0,139],[38,125],[59,128],[76,135],[57,139],[38,142],[10,161],[0,157]],
      [[55,91],[69,82],[103,81],[117,91],[106,102],[86,100],[68,103]],
      [[96,123],[108,119],[146,114],[161,115],[179,121],[172,136],[142,138],[122,136],[107,132]],
      [[184,100],[210,88],[239,89],[249,93],[252,103],[244,111],[218,110],[200,106]],
      [[273,62],[300,58],[315,64],[340,64],[356,74],[341,84],[304,81],[285,78]],
      [[375,69],[395,54],[432,49],[448,50],[466,42],[490,39],[504,46],[484,61],[450,65],[423,63],[395,75]],
      [[481,32],[504,26],[524,35],[544,25],[570,23],[585,32],[580,45],[544,49],[515,45],[501,41]],
      [[22,314],[59,310],[77,314],[106,306],[120,315],[114,333],[70,340],[36,328],[12,329]],
      [[213,318],[249,309],[263,297],[292,294],[308,307],[303,319],[279,329],[249,334],[222,333]],
      [[337,282],[358,271],[389,270],[404,267],[419,281],[403,294],[382,290],[374,300],[346,299]],
      [[476,301],[504,289],[526,279],[545,279],[565,269],[595,266],[600,309],[579,326],[558,326],[545,334],[521,334],[502,324],[489,326]]
    ];
    for(let i=0;i<fragments.length;i++){
      const a=fragments[i];
      poly(c,i%2?'#0c0916':'#0e0a1a',a);
      for(let j=0;j<a.length-1;j++){
        const [x,y]=a[j],[xx,yy]=a[j+1];
        seam(c,[x,y],[xx,yy],1,i%3?'#1a1125':'#21142b',.48);
        if(j%2!==0)jag(c,'#0a0813',[[x,y],[x,y+3+i%5]],1);
        if(i>6&&j%3===0)rock(c,x,y,8+j*.8,13+j,i%3);
      }
    }
    const braces=[[[69,140],[106,129],[172,122],[209,103],[250,93]],[[307,81],[346,74],[385,74],[429,57],[476,57],[516,44]]];
    for(const a of braces){
      jag(c,'#22162b',a,1);jag(c,'#0f0b18',a.map(([x,y])=>[x,y+3]),4);
      jag(c,'#2d1f36',a.map(([x,y])=>[x,y+4]),1);
      for(let j=0;j<a.length;j++){
        const [x,y]=a[j];jag(c,'#1c1429',[[x,y],[x-8,y+12],[x-8,y+24]],2);
        px(c,'#33213b',x,y+2,1,7);px(c,'#3f2a43',x,y-1,2);
      }
    }
    for(let i=0;i<242;i++){
      const x=floor(seed(i,2,12)*600),y=floor(seed(i,8,7)*355);
      const n=seed(i,27,13);
      if(n>.4&&n<.71)px(c,'#1b1126',x,y,1);
      else if(n>.94)px(c,'#2f1e38',x,y,1+(i%6===0?1:0));
    }
  }
  function inlay(c){
    // Break up the tile grid with rails, surviving mosaics and a depot apron.
    slabInset(c,109,213,50,43,0);
    slabInset(c,177,201,30,27,1);
    // Broken service track: long blue-slate caps alternate with reddish
    // terracotta. Gaps reveal a dark channel, not another framed rectangle.
    const steps=[[244,183,25,11],[270,180,24,12],[296,176,19,10],[315,174,21,8],[338,171,15,10]];
    for(let i=0;i<steps.length;i++){
      const [x,y,w,h]=steps[i];
      brick(c,x,y,w,h,i%2?paving[7]:paving[8],1);
      const q=seed(x,y,77);
      jag(c,'#61525d',[[x+3,y+4],[x+5+round(q*4),y+3],[x+11,y+4]]);
      if(i%2!==0)jag(c,'#282339',[[x+2,y+h],[x+7,y+h+1],[x+7,y+h+3]]);
    }
    slabInset(c,370,148,34,46,0);
    slabInset(c,507,118,52,41,0);
    // Imperfect diagonal line rather than a high-contrast border marking play.
    for(const a of [
      [[79,214],[112,205],[130,206]],[[224,159],[242,157],[257,158],[275,153]],
      [[355,152],[374,149],[395,144],[407,140]],[[509,108],[528,104],[561,102]]
    ])for(let i=1;i<a.length;i++){
      seam(c,a[i-1],a[i],1,'#674c54',.24);
      jag(c,'#332139',[a[i-1],[a[i][0]-2,a[i][1]]],1);
    }
    // Bathymetric bow-tie where raiders had an old survey plate.
    const cx=127,cy=236;
    for(const layer of [[27,14,'#413347'],[25,12,'#77606a'],[19,8,'#2b2239'],[12,4,'#615268']]){
      const [x,y,ink]=layer;
      const a=rel(cx,cy,[[x,0],[x-7,y],[0,y+1],[-x+7,y],[-x,0],[-x+7,-y],[0,-y-1],[x-7,-y],[x,0]]);
      for(let i=1;i<a.length;i++)seam(c,a[i-1],a[i],1,ink,.19);
    }
    jag(c,'#726077',rel(cx,cy,[[5,-3],[0,-7],[-5,-3],[0,1],[5,4],[0,8],[-5,4]]));
    jag(c,'#242035',rel(cx,cy,[[5,3],[0,-1],[-6,-6]]),2);
    for(const [x,y,s] of [[108,230,1],[140,232,-1],[273,199,1],[387,175,-1],[517,149,1]]){
      const a=rel(x,y,[[-1,-1],[5*s,-2],[7*s,0],[5*s,2],[-1,1]]);
      poly(c,'#5e4d59',a);
    }
  }
  function ironDivider(c,x,y){
    shadow(c,x,y,22,6);
    const a=rel(x,y,[[-17,-2],[-12,-7],[6,-13],[17,-12],[21,-8],[17,-1],[4,2],[-12,5]]);
    poly(c,'#181323',a);
    poly(c,'#3c2e41',rel(x,y,[[-16,-3],[-11,-7],[6,-12],[17,-11],[19,-8],[12,-5],[-5,0]]));
    jag(c,'#6a536a',a.slice(0,5),1);
    for(let j=-13;j<14;j+=3)px(c,j%2?'#513f50':'#392c42',x+j,y+round(-j*.25),1,3);
    for(let j=0;j<4;j++)jag(c,'#87674f',rel(x,y,[[-12+j*4,2-j],[-12+j*4,-1-j],[-13+j*4,-2-j]]));
    rails(c,[[x-9,y-7],[x+2,y-10],[x+13,y-12]],false);
    seam(c,[x-20,y+6],[x+6,y+14],1,'#a88462',.4);
    seam(c,[x-20,y-12],[x+7,y-23],1,'#967454',.37);
  }
  function bottomDrop(c) {
    for(let j=0;j<bottom.length-1;j++){
      const [x,y]=bottom[j],[xx,yy]=bottom[j+1];
      if(seed(x,j,7)<.21)continue;
      for(let z=x+2;z<xx;z+=3+floor(seed(j,x,30)*5)){
        const dy=seed(x,z,38),ty=y+(yy-y)*(z-x)/(xx-x);
        if(dy>.58)rock(c,z,ty+round(dy*15)+3,9+dy*15,11+dy*24,z%3===0?1:0);
        if(dy>.14&&dy<.28)rebar(c,z,ty+6,1);
      }
    }
    crystals(c,77,290,.76);crystals(c,310,259,1.08);crystals(c,477,230,1.22);crystals(c,548,210,.62);
    rails(c,[[40,288],[60,288],[79,287],[98,286],[111,286],[126,291],[147,293]],true);
    rails(c,[[214,274],[232,275],[248,263],[265,255],[281,250]],false);
    rails(c,[[326,252],[344,246],[362,236],[380,231]],true);
    rails(c,[[453,224],[471,218],[489,221],[504,225]],true);
    rails(c,[[532,207],[549,200],[565,198],[581,195]],false);
    for(const [x,y,d] of [[148,298,23],[233,282,30],[329,257,17],[483,228,27],[578,201,29]])hanging(c,x,y,d,1,2);
  }
  function masonry(c) {
    for(const [x,y,h,w,left] of [[51,214,44,12,true],[72,200,53,14,false],[92,187,39,12,true],
      [152,185,54,18,true],[182,177,58,18,false],[216,154,33,12,false],
      [239,150,46,17,true],[279,144,63,18,true],[301,146,49,17,true],
      [342,142,58,18,false],[367,138,46,15,false],[407,125,49,17,true],
      [471,115,49,19,false],[520,100,36,12,true],[566,98,63,19,false],[582,103,49,13,true]])column(c,x,y,h,w,left);
    buttress(c,112,185,0);
    buttress(c,200,178,1);
    buttress(c,254,147,0);
    buttress(c,322,146,2);
    buttress(c,386,138,2);
    buttress(c,438,121,1);
    buttress(c,491,108,0);
    buttress(c,544,98,2);
    for(let i=0;i<21;i++){
      const [x,y]=top[i];
      if(i%3===0)rebar(c,x+3,y-38,1,true);
      if(i%2===0&&i>0&&i<16)hanging(c,x-9,y-33,17+(i%4)*4,4,2);
      if(i%3===1||i%4===2)rock(c,x+4,y-2,10+(i%4)*3,8+(i%3)*7,i%3);
    }
    crystals(c,387,139,.68);
    gate(c);
  }
  function storyProps(c) {
    const main=[[132,198],[137,202],[142,204],[147,208],[147,214],[142,218],[151,223],[171,224],
      [177,226],[186,229],[201,229],[211,226],[225,225],[234,220],[248,221],[262,219],[266,217],
      [274,216],[277,212],[293,211],[304,207],[313,200],[323,198],[327,198],[335,200],[342,197],
      [347,193],[355,192],[367,185],[374,177],[384,173],[394,165],[403,164],[411,161],[416,157],
      [426,152],[435,147],[442,143],[454,143],[462,140],[471,138],[482,132],[492,134],[500,138],[514,143],[526,140],[530,137],[537,136]];
    const branch=[[384,173],[395,179],[400,180],[411,182],[424,181],[428,185],[438,184],[443,189],[454,190],[463,197],[471,206],[473,217],[478,225],[486,228],[490,235],[489,240]];
    cable(c,main);cable(c,branch,'#5e4b68');circleCoil(c,137,215);
    crate(c,133,197,23,16);crate(c,151,194,17,13);barrel(c,160,189,12,16,false);
    barrel(c,49,287,13,16,false);barrel(c,57,286,11,14,true);
    crate(c,292,249,17,12);boxStraps(c,293,249);
    crate(c,283,148,19,14);barrel(c,306,148,13,14);
    barrel(c,338,245,12,13,true);barrel(c,345,243,9,11);
    crate(c,509,200,21,15);crate(c,531,204,21,14);
    barrel(c,565,111,12,16,true);barrel(c,575,113,12,15);
    ironDivider(c,463,163);
    // Ash circle around old brazier and warped plates beyond it.
    for(let j=0;j<100;j++){
      const b=lamps[j%lamps.length],r=seed(j,3,7),x=b.x+round((seed(j,1,2)-.5)*22),y=b.y+floor(r*12);
      if(r>.23)px(c,j%3===0?'#523644':'#311f32',x,y,1+(r>.8?1:0));
      if(j%9===1)px(c,'#82514c',x+2,y-3,1,1);
    }
    for(const b of lamps)brazier(c,b);
    receiver(c,538,136);
    for(const [x,y] of [[127,295],[175,286],[345,246],[405,228],[461,212]]){
      rock(c,x,y,10,7,1);rock(c,x+8,y-2,6,5);chip(c,x-4,y+2,3);
    }
    function boxStraps(c,x,y){
      jag(c,'#9991a1',rel(x,y,[[-8,-10],[-3,-7],[-2,-1]]));
      jag(c,'#493951',rel(x,y,[[-8,-9],[-3,-6],[-2,-1]]));
    }
  }
  function bakeLighting(c) {
    // Use fine discrete radial bands. Dark negative space stays untouched;
    // texture comes from the actual masonry, never a screen-wide bitmap overlay.
    const img=c.getImageData(0,0,W,H),d=img.data;
    const warmR=lamps.map(b=>[(b.x|0),b.y-(b.k==='bracket'?12:17),b.r]);
    for(let i=0;i<W*H;i++){
      const y=floor(i/W), x=i%W,j=i*4;
      const r=d[j],g=d[j+1],b=d[j+2], lum=(r+g+b)/3;
      let v=0,w=0;
      for(const [lx,ly,rr] of warmR){
        if(abs(x-lx)>rr||abs(y-ly)>rr)continue;
        const t=max(0,1-hypot(x-lx,(y-ly)*(y<ly?1.27:.83))/rr);
        v+=t*t*(y<ly?.96:1.04);
      }
      for(const [lx,ly,rr] of cold){
        if(abs(x-lx)>rr||abs(y-ly)>rr)continue;
        const t=max(0,1-hypot(x-lx,(y-ly)*(y<ly?1.23:.82))/rr);
        w+=t*t;
      }
      const damp=.8+min(1.2,lum*.037)*.25;
      const warm=min(.87, max(0,round(v*29)/29))*damp*min(1,lum/24);
      const cyan=min(.75,max(0,round(w*25)/25))*damp*min(1,lum/27);
      const depth=.88+max(warm,cyan)*.17;
      d[j]=min(255,round((r*depth+warm*(75+lum*.21)+cyan*3)*1.03));
      d[j+1]=min(255,round(g*depth+warm*(43+lum*.23)+cyan*45));
      d[j+2]=min(255,round(b*depth+warm*6+cyan*63+(lum>14?3:0)));
    }
    c.putImageData(img,0,0);
  }
  function createPlate(){
    const base=canvas(),p=base.getContext('2d',{alpha:false});
    deepVoid(p);
    for(const a of pits){
      rock(p,a[0][0]+24,a[0][1]+22,19,21,1);
      poly(p,'#1c1328',a.map(([x,y])=>[x,y+7]));poly(p,'#2b2034',a);
      for(let i=1;i<a.length;i++)seam(p,a[i-1],a[i],1,'#4e3853',.31);
    }
    stoneFaces(p,bottom,false);stoneFaces(p,top,true);
    const floor=canvas(),f=floor.getContext('2d');
    floorTiles(f);inlay(f);stains(f);
    const stencil=canvas(),m=stencil.getContext('2d');
    poly(m,'#fff',broad);
    f.globalCompositeOperation='destination-in';f.drawImage(stencil,0,0);
    p.drawImage(floor,0,0);
    border(p,top,false);border(p,bottom,true);
    debris(p,top);debris(p,bottom,true);
    bottomDrop(p);masonry(p);storyProps(p);
    bakeLighting(p);
    return base;
  }
  const footprints=[
    ...Array.from({length:36},(_,j)=>[seed(j,1,72)*574+15,seed(j,3,28)*279+48,seed(j,126,9)]),
    ...Array.from({length:37},(_,j)=>[seed(j,6,58)*580,seed(j,8,19)*346,seed(j,67,9)])
  ];
  function dust(c,t,motion){
    for(let j=0;j<footprints.length;j++){
      const [x,y,w]=footprints[j],d=sin(t*.72+j*9.1);
      if(w<.17||d*.55+.45<w*.48)continue;
      const blue=j%4!==0;
      if(j%5===1&&motion){
        const x1=x+sin(t*.65+j)*4,y1=y+w*sin(t*.4+j)*7;
        px(c,blue?'#615778':'#8c5c6e',x1,y1,1,1);
      }else if(j%2===0)px(c,blue?'#403751':'#67506a',x,y,1,1);
    }
  }
  function gateFlicker(c,t,motion){
    const x=27,y=236;
    const core=rel(x,y,[[0,5],[-1,-4],[-1,-16],[2,-22],[0,-26],[4,-34],[2,-40],[7,-53]]);
    jag(c,motion&&floor(t*3)%2?'#79c6d1':'#93e4e0',core,1);
    for(let j=0;j<13;j++){
      const a=seed(j,29,39),b=seed(j,91,36);
      const n=motion?wrap(t*(7+a*3)+j*9,55):floor(a*55);
      const yy=y-6-n+(1-b)*3;
      const xx=x+sin(n*.07+a*2)*4+b*9;
      if(n<31||j%3===0)px(c,n>41?'#365d78':n>22?'#8ccad6':'#557e9c',xx,yy,1,1);
    }
  }
  function markerPing(c,x,y,v,start,size){
    if(v<=0)return;
    const r=round(4+ease(start)*size),d=round(r*.42), ink=v>.65?'#975e4d':v>.28?'#764c51':'#573645';
    const a=rel(x,y,[[r,1],[r-3,d-1],[r-5,d],[-r+5,d],[-r+3,d-1],[-r,1],[-r+3,-d+1],[-r+6,-d],[r-6,-d],[r-3,-d+1],[r,1]]);
    for(let j=1;j<a.length;j++)if(j%3!==0||v>.75)jag(c,ink,[a[j-1],a[j]],1);
  }
  function signalBoost(s,t,allowMotion){
    if(!s.answered||s.plantedAt==null)return 0;
    if(!allowMotion)return .42;
    const age=t-s.plantedAt-2.8;
    let gain=0;
    for(const [on,len] of [[0,.12],[.2,.12],[.7,.58]]){
      const local=(age-on)/len;
      if(local>=0&&local<=1)gain=max(gain,1-local*.94);
    }
    return gain;
  }
  function draw(c,s){
    if(!plate)plate=createPlate();
    const t=s.motion?s.time:0;
    c.save();c.imageSmoothingEnabled=false;
    c.drawImage(plate,0,0,W*T,H*T);
    c.scale(T,T);
    for(let j=0;j<lamps.length;j++)fire(c,lamps[j],j,t,s.motion);
    gateFlicker(c,t,s.motion);
    dust(c,t,s.motion);
    bulkhead(c,s.phase==="exit");
    serviceDoor(c,s.exit,s.phase==="exit",t);
    const mx=round(s.marker.x/T),my=round(s.marker.y/T);
    const rx=round(s.radio.x/T),ry=round(s.radio.y/T);const hot=signalBoost(s,t,s.motion);
    socket(c,mx,my);
    if(hot>.11){
      receiver(c,rx,ry,hot);
      if(s.motion)markerPing(c,rx+2,ry-10,hot,1-hot,17);
    }
    if(s.marked&&s.plantedAt!=null&&s.motion){
      const enter=(s.time-s.plantedAt-.32)/.43;
      if(enter>0&&enter<1)markerPing(c,mx,my,1-enter,enter,17);
    }
    c.restore();
    // In depth order; the player should occlude the sign when on the same foot
    // row, not be occluded behind a foreground UI overlay.
    const z=[
      [s.marker.y-.01,()=>{
        if(!s.marked||s.plantedAt==null)return;
        const age=s.motion?s.time-s.plantedAt:2;
        if(age<.32)return;
        c.save();c.scale(T,T);
        yellow(c,mx,my,.45+.55*ease((age-.32)/.20),hot);
        c.restore();
      }],
      [s.iwa.y,()=>window.PixelActors?.draw(c,s.iwa,s,t,true)],
      [s.player.y,()=>window.PixelActors?.draw(c,s.player,s,t,false)]
    ];
    z.sort((a,b)=>a[0]-b[0]);for(const [,paint] of z)paint();
    c.save();c.scale(T,T);
    if(s.phase==='meet')reticle(c,round(s.iwa.x/T),round(s.iwa.y/T)-43,t);
    if(s.phase==='exit'&&s.exit)reticle(c,round(s.exit.x/T)+3,round(s.exit.y/T)-28,t);
    if(s.phase==='mark'){
      const overActor=abs(s.player.x-s.marker.x)<20&&abs(s.player.y-s.marker.y)<55;
      reticle(c,mx+(overActor?15:0),my-17,t);
    }
    c.restore();
  }
  window.Scene = Object.freeze({draw,ready:Promise.resolve(true),pixelScale:T});
})();
