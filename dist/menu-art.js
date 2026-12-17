/* Wartownia 17 · the last signal
   Original miniature matte painting. Coordinates are native art pixels,
   origin above the breach. Bake the skyline and costume only on resize. */
(() => {
  'use strict';
  let plate;
  const {sin, cos, floor, round, abs, PI} = Math;
  const TAU = 2*PI;
  function layer(w,h) {
    const c=document.createElement('canvas');
    c.width=w; c.height=h;
    return c;
  }
  function paint(c, ox=0, oy=0) {
    const g=c.getContext('2d');
    g.setTransform(1,0,0,1,ox,oy);
    g.imageSmoothingEnabled=false;
    const rect=(color,x,y,w=1,h=1)=>{
      g.fillStyle=color; g.fillRect(round(x),round(y),round(w),round(h));
    };
    function line(color,x,y,u,v,size=1) {
      const n=Math.max(1, Math.ceil(Math.max(abs(u-x),abs(v-y))));
      g.fillStyle=color;
      for(let i=0;i<=n;i++) g.fillRect(round(x+(u-x)*i/n),round(y+(v-y)*i/n),size,size);
    }
    function poly(color,...p) {
      // Scan-conversion keeps silhouettes and diagonal bevels on the pixel grid.
      const ys=p.filter((_,i)=>i%2);
      const top=floor(Math.min(...ys)), end=Math.ceil(Math.max(...ys));
      g.fillStyle=color;
      for(let y=top;y<end;y++) {
        const xs=[];
        for(let i=0,j=p.length-2;i<p.length;j=i,i+=2) {
          const a=p[i+1],b=p[j+1];
          if((a<=y && b>y)||(b<=y && a>y)) xs.push(round(p[i]+(y-a)*(p[j]-p[i])/(b-a)));
        }
        xs.sort((a,b)=>a-b);
        for(let i=0;i<xs.length-1;i+=2) g.fillRect(xs[i],y,xs[i+1]-xs[i],1);
      }
    }
    function glow(x,y,w,h,center,rim) {
      g.save(); g.translate(round(x),round(y)); g.scale(w,h);
      const glow=g.createRadialGradient(0,0,0,0,0,1);
      glow.addColorStop(0,center);
      glow.addColorStop(.46,rim);
      glow.addColorStop(1,'#00000000');
      g.fillStyle=glow; g.fillRect(-1,-1,2,2);
      g.restore();
    }
    function ramp(y,to,colors) {
      const value=g.createLinearGradient(0,y,0,to);
      colors.forEach((v,i)=>value.addColorStop(i/(colors.length-1),v));
      return value;
    }
    return {g,rect,line,poly,glow,ramp};
  }

  function compose(w,h,phone) {
    const origin=round(w*(phone?.585:.755)), oy=phone?round(h*.45)-223:0;
    const left=-origin, right=w+left, bottom=h-oy;
    const sky=layer(w,h), hero=layer(154,178);
    const {g,rect:R,line:L,poly:P,glow:G,ramp}=paint(sky,origin,oy);
    let seed=21771;
    const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
    const range=(a,b)=>a+floor(rnd()*(b-a));
    R(ramp(-20,184,['#100e25','#242052','#62599e','#eb94a7','#fcc19f']),left,-oy,w,bottom+oy);
    G(-7,126,185,158,'#c8dfff','#7065d6');
    // High altocumulus, swept toward the rift by the pressure front.
    for(let i=0;i<94;i++){
      const x=range(left,right), y=range(-oy-7,124);
      const l=range(10,94),k=range(3,14);
      P(y<76?'#1e163936':'#8259963a',x,y,x+l*.31,y-k,x+l*.47,y-k+2,x+l*.56,y-k*.46,x+l,y+k*.4,x+l*.38,y+k*.26);
      R('#cfb6fb1d',x+l*.42,y-k+2,l*.16,1);
    }
    for(let i=0;i<154;i++) R(i%4?'#cec2ff5b':'#c6e7ffad',range(left,right),range(-oy,110));
    // Four skyline silhouettes: roof tanks, antennas and occupied windows.
    for(let z=0;z<4;z++){
      for(let x=left-4;x<right;){
        const bw=range(7+4*z,18+6*z), dist=Math.min(1,abs(x+bw/2)/105);
        const y=round((142+7*z)-dist*range(19,66+z*13)+range(-5,5));
        const col=['#7b6290','#524977','#322e57','#191a39'][z];
        R(col,x,y,bw,191-y);
        R(col,x+2,y-range(2,7),bw*.42,9);
        if(rnd()<.42){
          const a=range(9,24);
          R(col,x+3,y-a,1,a);
          R('#ff996f',x+3,y-a,1,1);
        }
        R('#1314374a',x+bw*.66,y,bw*.34,181-y);
        R('#cab3ff57',x+(x<0?bw-1:0),y,1,176-y);
        for(let wy=y+4;wy<175;wy+=4)
          for(let wx=x+2;wx<x+bw-2;wx+=4) if (rnd()<.29) R(rnd()<.3?'#ffc18d99':'#8cb8f399',wx,wy,2,1);
        x+=bw+range(-1,4);
      }
    }
    G(0,112,150,144,'#edffff','#77bdffce');
    G(1,54,104,121,'#affaff','#7651f1a8');
    // Asymmetric, torn, luminous wound in the sky. A second city hangs
    // upside-down within the gap; layers of spectral light curl around it.
    function edge(y,side) {
      const a=(y-98)/80;
      return round((1-a*a)*side*(52+7*sin(y*.055+side)+2*sin(y*.21+side)) + (98-y)*.115+1.6*sin(y*.57)+sin(y*1.94));
    }
    const abyss=ramp(15,178,['#9286ff','#341b96','#170f42','#2c258a','#5aefff']);
    for(let y=18;y<178;y++){
      const a=edge(y,-1), b=edge(y,1);
      const t=sin((y-18)*PI/160);
      for(const s of [-1,1]){
        const x=s>0?b:a;
        const spill=(wi,c)=>R(c,x-(s<0?wi:0),y,wi,1);
        spill((20+range(0,5))*t,'#7040e44d');
        spill((12+range(0,4))*t,'#b4b1ff96');
        spill((7+range(0,3))*t,'#4fc4ff');
        spill(range(2,6),'#ecffff');
      }
      R(abyss,a,y,b-a);
      R('#9df5ff',a,y,2,1); R('#d3ffff',b-2,y,2,1);
      R('#7eb5ff8a',a+2,y,range(1,6)*t,1); R('#c587ff9a',b-6,y,4*t,1);
    }
    G(0,152,45,77,'#79efff8d','#4380ff59');
    for(let i=0;i<22;i++){
      const x=range(-23,32), y=43+abs(x)*.74+range(4,44), sz=range(2,8);
      P('#19124d99',x,48+abs(x),x+sz,49+abs(x),x+sz,y,x+sz*.4,y+3,x,y-1);
      R('#6aa2e580',x+sz-1,y-6,1,range(4,15));
    }
    for(let i=0;i<128;i++) {
      const y=range(38,162),x=range(edge(y,-1)+6,edge(y,1)-6);
      R(i%7?'#d4cfff93':'#c0faff',x,y);
    }
    // A vertical white fault splits the dark interior, with stray tributaries.
    const fault=[9,2,12,23,5,39,14,59,3,84,7,93,-5,121,-2,129,-11,159,-8,176];
    for(let i=0;i<fault.length-2;i+=2){
      const [x,y,u,v]=fault.slice(i,i+4);
      L('#70a8ff35',x-3,y,u-3,v,7); L('#80cbffa6',x-1,y,u-1,v,3); L('#ccffff',x,y,u,v);
      if(i%4===0){
        const to=x+range(-17,20);
        L('#96c7ffbd',x,y,to,y+13); L('#93c1ff7c',to,y+13,to+2,y+22);
      }
    }
    G(-4,118,36,70,'#7fdaff9a','#5859fb5a');
    G(-4,163,91,36,'#efffff','#5edfffba');
    for(let i=0;i<34;i++){
      const x=range(-56,60),l=range(5,34);
      R('#bcffff85',x,174-l,1,l);
    }
    // Quay, parapets, posts and lamps disappearing in the light.
    for(const s of [-1,1]){
      const x=s*56;
      for(let n=0;n<6;n++){
        const d=(n*n+2)*3, bx=x+s*d, k=1+floor(n*.55);
        R('#17152e',bx,167-k*6,k,8*k);
        R('#68649c',bx+(s<0?k-1:0),167-k*6,1,k*6);
        R('#28233e',bx-1,166-k*6,k+2,2);
        if(n%2===0){R('#ffa859',bx,164-k*6,k,2); G(bx+1,165-k*6,7,7,'#ffa655bb','#e3433629');}
      }
      L('#191932',x,165,x+s*110,154,2);
      L('#171630',x,171,x+s*110,169,2);
      P('#101127',x,172,x+s*151,171,x+s*158,199,x,176);
    }
    const ground=ramp(173,291,['#4a467b','#252644','#16142b','#0a091a']);
    R(ground,left,174,w,bottom-173);
    G(-8,175,114,49,'#bdfbff','#6276d0be');
    for(let i=0;i<13;i++){
      const x=(i-6)*15;
      L('#0a0a2390',x,175,x*4,305);
    }
    for(const y of [177,182,190,202,222,249,284]) {
      R('#1011278f',left,y,w,1); R('#c4b8ff27',left,y+1,w,1);
    }
    // Broken reflection of the vertical breach in rain-polished paving.
    for(let i=0;i<2600;i++){
      const y=range(174,292), center=(y-174)*.16-8;
      const x=range(left,right), bright=abs(x-center)<(52+(y-174)*.4)*rnd();
      R(bright?(y<200?'#c2fbffaa':'#818dff60'):i%3?'#090a2260':'#b0c9ff30',x,y,range(1,3+(y-170)*.11),1);
    }
    for(let i=0;i<127;i++){
      const y=range(174,261),x=(y-174)*.08-11+range(-14,14);
      R(y<210?'#d4ffff99':'#c2e9ff52',x,y,range(2,16),1);
    }
    // Distressed lane markings, broken curbs, wet gravel.
    for(const side of [-1,1]){
      for(let i=0;i<18;i++){
        const t=i*i/2,x=side*(33+t*.9);
        L(i%2?'#eeccae68':'#ffc49036',x,178+t,x+side*i*.9,178+t+i,i*.16+1|0);
      }
      for(let i=0;i<83;i++){
        const y=range(177,279), x=side*range(50+(y-177)*.65,216), k=range(1,5);
        P('#111126',x-k,y,x-k*.45,y-k,x+k,y-k*.5,x+k*2,y+1);
        R('#69648a',x-k*.5,y-k,k);
      }
    }
    // Wartownia 17: torn canopy, scaffold, hanging lines and beacon.
    const post=round(Math.min(96,right-18));
    for(const s of [-1,1]){
      const x=s>0?post:-119;
      R('#0d0e24',x,0,9,205);
      R('#45436b',x+(s>0?0:8),0,1,187);
      R('#10112a',x+s*18,-oy,5,199+oy);
      for(let y=-30;y<200;y+=27) {
        R('#11122c',x-3,y,15,4);
        L('#11112b',x+3,y,x+s*20,y+26,3);
      }
      P('#0a0d21',x-2,199,x-18,207,x+29,209,x+30,178,x+4,178);
      P('#28243f',x,180,x+5,181,x+3,198,x-14,205);
    }
    const cable=(x,y,u,v,sag,c,thickness=1)=>{
      for(let i=0;i<60;i++){
        const point=t=>[x+t*(u-x),y+t*(v-y)+sag*t*(1-t)*4];
        L(c,...point(i/60),...point((i+1)/60),thickness);
      }
    };
    cable(-176,-25,post,-17,35,'#161329',2);
    cable(-163,-17,post,-23,41,'#201936');
    cable(-119,23,-60,-5,19,'#110f26',2);
    cable(-118,28,-62,-6,25,'#110f26');
    cable(post,12,post-47,-8,26,'#12112b',2);
    cable(post,17,post-46,-9,29,'#151430');
    for(let i=0;i<9;i++){
      const x=post-16+range(-1,4),y=range(42,112);
      R('#13162e',x,y,1,range(1,8));
    }
    const sx=post-18;
    R('#0d0f24',sx-2,54,30,4); R('#191830',sx,58,27,34);
    R('#505071',sx,58,1,33); R('#ba715f',sx,59,25,2); R('#ba715f',sx,88,26,2);
    const stencil=['0110011111','1110000011','0110000110','0110001100','0110001100','0110001100','1111011000'];
    stencil.forEach((s,y)=>[...s].forEach((value,j)=>{if(value==='1')R('#e7cabb',sx+3+j*2,66+y*2,2,2);}));
    R('#312740',sx+1,73,4,1); R('#272341',sx+16,78,3,1);
    // Portable generator and the amber lens of the warning lamp.
    const lamp=post-20;
    R('#121325',lamp-9,161,39,29);R('#484061',lamp-9,160,40,2);
    R('#212037',lamp-7,165,36,22); R('#0c0d23',lamp-6,165,26,20);
    for(let k=0;k<6;k++)R('#46344a',lamp-5,167+k*3,23,1);
    R('#796078',lamp-9,162,2,27);R('#37334e',lamp-11,188,42,3);
    R('#19162d',lamp-4,148,8,12);R('#f17347',lamp-3,148,6,9);
    R('#ffd991',lamp-2,149,4,7);R('#fffbe5',lamp-1,149,2,6);
    R('#ef813e',lamp-7,160,20,1);
    G(lamp,152,42,36,'#ffb354ac','#ec4d2037');
    G(lamp+6,200,40,28,'#ea632c6a','#de433216');
    for(let j=0;j<68;j++) {
      const dt=range(0,83);
      R(dt<29?'#ffa36eaa':'#ff854c65',lamp+dt*.33+range(-9,6),193+dt,range(2,9),1);
    }
    for(let j=0;j<2400;j++){
      R(j%2?'#cbc6ff0b':'#080a2012',range(left,right),range(-oy,bottom),range(1,3));
    }
    // Shadow falls away from the fracture, behind Leon.
    P('#0a0a1cbe',-56,229,-42,229,-24,227,-37,262,-58,295,-110,298);
    G(-42,233,53,8,'#080616','#0a091a87');
    if(phone) R(ramp(235,315,['#0a091a00','#0a091aaa','#0a091a']),left,235,w,81);
    drawLeon(paint(hero,80,0));
    const particles=Array.from({length:155},()=>[rnd(),rnd(),rnd(),rnd()]);
    return {sky,hero,frame:layer(w,h),origin,oy,lamp,w,h,phone,particles,left,right,edge};
  }

  function drawLeon({rect:R,line:L,poly:P}) {
    // At 1x, a 139-pixel figure seen from behind. Cold light from the Gate,
    // a warm edge from the lamps. Olive rescue canvas and chestnut hair.
    const ink='#0b0c1e',shade='#171832',mid='#273149',cloth='#395554',lit='#648986',
          blue='#a1e2f5',gold='#ffd080',warm='#db804e',strap='#503744',hair='#29192c';
    // Legs and reinforced boots.
    P(ink,-17,70,12,71,16,92,16,106,20,119,20,130,27,134,30,138,29,141,12,141,9,137,8,123,3,105,-2,89,-8,106,-11,129,-10,140,-27,141,-27,136,-21,128,-21,118,-19,101,-21,92);
    P(shade,-17,85,-4,86,-10,105,-17,108,-13,110,-18,121,-20,114);
    P('#302844',4,90,13,87,14,100,10,102,16,104,11,106,17,111,17,123,13,123,7,103);
    P(mid,-14,103,-10,100,-13,111,-17,107,-12,108);
    P('#51435b',-18,135,-13,131,-12,137,-23,137);
    P('#564455',10,130,18,129,20,134,26,136,11,136);
    L('#84b0c2',-4,91,-9,105); L('#607f9e',-9,106,-12,127);
    L('#79b5d6',14,88,15,105);L('#78a6ce',15,107,19,122);
    L('#baa698',21,131,28,135);R('#e6ab83',27,136,3,1);
    R('#393149',-21,126,9,3);R('#463647',10,123,10,3);R('#887675',16,124,3,1);
    // Left sleeve and gloved hand.
    P(ink,-10,25,-20,30,-25,53,-30,73,-25,84,-20,83,-19,72,-12,51);
    P(cloth,-19,31,-23,34,-26,56,-23,55,-27,67,-22,69,-18,49);
    P(mid,-21,47,-25,52,-22,56,-26,64,-20,60);
    R('#819590',-28,66,8,3);R('#35293e',-29,71,8,3);R('#876668',-28,75,2,6);
    // Jacket with raised windbreaker collar.
    P(ink,-8,17,8,16,16,25,21,35,17,53,14,67,20,80,15,88,-2,84,-22,90,-19,76,-21,58,-16,34);
    P(cloth,-17,35,-7,26,9,25,16,33,12,58,16,68,4,71,-8,78,-19,79,-15,66);
    P('#1b2b38',-15,37,2,42,10,57,9,72,-19,84,-8,61);
    P(mid,-9,77,11,66,16,80,-3,79,-17,85);
    P(lit,8,26,15,27,18,37,12,60,10,47,6,36);
    L('#789da0',-20,86,-5,81);L('#9c9887',-4,81,14,85);
    R('#151931',-15,69,27,4);R('#745049',3,69,9,3);
    // Right arm, armband, hand wraps and the short knife (no aura yet).
    P(ink,12,28,19,31,23,47,21,52,25,63,24,71,26,79,20,84,15,77,14,67,12,54,10,50);
    P(cloth,14,29,18,31,22,47,18,52,23,59,22,68,16,66,13,56,15,46,9,39);
    P(lit,13,29,18,32,20,42,17,44,13,40,15,37,11,37);
    P('#283a46',12,42,17,45,19,49,15,53,21,58,15,64,14,57,11,53);
    L(blue,14,28,19,32);L(blue,19,32,22,47);L(blue,21,52,24,61);
    L('#975742',12,44,20,42,3);L(gold,16,43,21,42);
    L('#b8c2bb',16,65,23,64,3);L('#e2e8d0',17,70,24,69,2);R('#859195',17,68,7);
    P(strap,17,72,23,71,25,77,21,81,17,77);L('#c8a287',24,73,24,77);
    L('#06091d',15,72,29,80,3);L('#8e755f',26,82,30,77,2);
    P('#273b61',27,80,32,79,51,95,41,92,29,85);P('#8097b8',28,81,32,80,51,95,32,85);
    L('#edf9fc',31,79,50,94);R('#fbffff',36,82,2);
    // Backpack top, fastenings, orange lifeline.
    L(ink,7,31,12,52,3); L('#8a634f',7,32,11,48);
    P(ink,-20,31,1,29,7,36,8,65,2,71,-19,72,-23,68,-24,39);
    P('#29223b',-17,33,-1,31,4,35,6,64,1,68,-20,69,-21,38);
    P('#473544',-19,35,-2,32,3,34,5,43,-17,45,-21,42);
    P('#64494c',-18,35,-3,32,3,35,-9,36,-19,40);
    R('#191830',-19,44,22,3);R('#685059',-17,49,18,12);R('#3b3044',-17,52,18,10);
    R('#2d2539',-13,35,3,30);R('#846650',-14,43,5,3);
    R('#231c32',-2,34,2,16);R('#af835a',-3,42,4,2);
    L('#958471',0,32,4,36);L('#98947d',4,36,5,45);
    R('#17152b',-23,51,5,14);R('#613b42',-22,53,4,10);
    R(warm,-22,52,4,2);R(gold,-21,52,1,1);
    R('#f1b059',-8,53,5,2);R('#f1b059',-6,52,1,4);
    L('#994638',-18,66,5,59,2);L('#eb9551',-17,66,5,59);
    // Profile and short, windswept hair.
    P(ink,-13,24,-15,19,-9,19,-7,13,5,13,13,10,11,22,15,27,8,30,-5,29);
    P('#945349',-5,15,10,8,12,16,14,17,12,18,11,22,7,23,4,28,-5,23);
    P('#ffcd98',8,14,12,12,12,16,14,17,12,18,11,22,8,22);
    R('#723745',11,15,2,1);R('#aa5542',11,19,2,1);
    P(ink,-13,20,-11,15,-18,15,-13,9,-18,9,-10,5,-12,1,-7,3,-4,-1,1,1,6,-1,6,2,14,1,11,4,16,8,12,8,15,12,9,10,10,15,7,13,4,21,-4,24,-10,21);
    P(hair,-14,9,-6,6,-8,3,2,4,6,2,11,5,6,7,11,10,-3,17,-12,17,-9,12);
    P('#623543',-6,5,0,2,3,4,7,3,12,7,6,6,1,9,0,6,-9,9);
    L('#eb9866',5,1,10,3);L('#f6cb90',10,3,14,7);L('#5a7ba6',-13,6,-6,2);
    R('#c26e4e',6,13,2,4);R('#e8cd90',6,17,2,1);
    P('#273143',-15,19,-3,23,5,21,10,25,6,30,-3,28,-13,30);
    L('#829a9b',-14,19,-3,22);L(blue,5,21,9,25);L('#d28553',2,27,10,25);
  }

  function animate(p,t) {
    const {w,h,origin,oy,hero,frame,sky,lamp,particles,left}=p;
    const {g,rect:R,line:L,poly:P,glow:G}=paint(frame,origin,oy);
    g.drawImage(sky,left,-oy);
    const pulse=.5+.5*sin(t*1.35);
    g.globalAlpha=.35+pulse*.5;
    G(0,89,10+pulse*6,117,'#b3fcffac','#638bff55');
    G(-7,170,114,11,'#ffffffcd','#4acbffa0');
    g.globalAlpha=.56+.38*cos(t*1.79);
    G(lamp,152,38,27,'#ffd869de','#f75b321e');
    R('#ffca8a',lamp-14,152,27,1);
    g.globalAlpha=1;
    // Curled sheets of energy rise on the rim, more slowly than the rain.
    for(let i=0;i<8;i++){
      const s=i%2?1:-1, f=(i*.123+t*(.118+.009*(i%3)))%1;
      const y=round(155-124*f), x=p.edge(y,s)+3*s;
      g.globalAlpha=sin(f*PI)*.74;
      G(x,y,11,21,'#b3ffff','#99dfff7f');
      for(let j=0;j<20;j++){
        const v=y+j-10;
        g.globalAlpha=sin(f*PI)*sin(j*PI/20)*.87;
        R('#dbffff',p.edge(v,s)+s*(7+3*sin(j*.29+i)),v,1,1);
      }
    }
    // Small rings break up the reflection on the pavement after raindrops.
    for(let i=0;i<17;i++){
      const [a,b,c]=particles[i], f=(b+t*.79)%1;
      const x=-72+a*154,y=187+round(c*84),r=round(2+7*f);
      g.globalAlpha=sin(PI*f)*.48;
      R('#98bcee',x-r,y,2,1);R('#98bcee',x+r,y,2,1);
      R('#b8e3ff',x-r+2,y+1,2*r-2,1);
      R('#a8d1ff',x-r+2,y-1,r-1,1);
    }
    g.globalAlpha=1;
    // Slabs of road torn free and suspended in the updraft.
    for(const [x,y,size,phase] of [[-60,64,5,0],[61,117,6,2],[33,154,4,3],[44,88,3,7],[-31,73,3,9],[26,45,2,11],[-64,157,7,8],[42,133,2,9],[29,116,2,14],[57,139,3,12],[-57,100,2,16]]){
      const u=x+sin(t*.72+phase)*1.8,v=y+cos(t*.87+phase)*3;
      P('#191731',u-size,v-size,u+size,v-size*.5,u+size*.7,v+size,u-size*.7,v+size*.55);
      P('#56468e',u-size,v-size,u+size,v-size*.5,u+size*.5,v,u-size*.7,v);
      L('#adfaff',u-size,v-size,u+size,v-size*.5);
    }
    for(let i=0;i<particles.length;i++){
      const [a,b,c,d]=particles[i];
      if(i<58){
        const y=177+floor(83*b),x=(i%4===0?lamp+b*26:-8)+(a-.5)*68+3*sin(t*.71+i);
        g.globalAlpha=.12+.45*(.5+.5*cos(i+t*(1.9+d)));
        R(i%4===0?'#ffc797':'#b0eaff',x,y,3+9*c,1);
      }else if(i<126){
        const f=(a+t*(.039+.073*d))%1;
        const x=(b-.5)*150+8*sin(i+t)+4*sin(t*.97+i*.2), y=177-f*155;
        g.globalAlpha=sin(f*PI)*.91;
        R(i%5?'#b6faff':'#ffffff',x,y,1,1+2*c);
        if(i%11===0){R('#c9faff',x-1,y,3);R('#c9faff',x,y-1,1,4);}
      }else{
        const f=(b+t*.081)%1;
        const x=lamp-f*136+sin(i+t)*7,y=155-f*93+cos(i+t)*12;
        g.globalAlpha=sin(f*PI);
        R('#ffc280',x,y,i%3?1:2,2);
      }
    }
    g.globalAlpha=1;
    const hx=-35, hy=92;
    // Loose end of the orange recovery strap at the shoulder.
    for(let k=68;k>=0;k--){
      const u=k/68, y=hy+28+u*(8*sin(t*2.7-u*6)+3*sin(t*4.2-u*10))-12*u;
      R('#6d3041',hx-10-k,y,1,5-3*u);
      R('#da6644',hx-10-k,y,1,3-2*u);
      if(k<45) R('#ed9651',hx-10-k,y);
    }
    g.drawImage(hero,hx-80,hy);
    // Slanting rain. One cycle maps exactly onto itself off-screen.
    for(let i=0;i<particles.length;i++){
      const [a,b,c,d]=particles[i], y=-oy-15+((b+t*(.28+.32*d))%1)*(h+28);
      const x=left+a*(w+79)-y*.24;
      g.globalAlpha=.11+c*.18;
      L('#b3dfff',x,y,x-1.6*c,y+2+c*5);
    }
    g.globalAlpha=1;
  }
  function draw(canvas,seconds,reducedMotion){
    const W=canvas.width,H=canvas.height;
    if(!W||!H) return;
    const ratio=W/H,phone=ratio<=1.10;
    const h=phone?502:288, w=Math.min(1480,Math.max(1,round(h*ratio)));
    if(!plate || plate.w!==w || plate.h!==h) plate=compose(w,h,phone);
    const tick=reducedMotion?0:floor((seconds||0)*24);
    if(plate.tick!==tick) { animate(plate,tick/24); plate.tick=tick; }
    const g=canvas.getContext('2d');
    g.save();
    g.setTransform(1,0,0,1,0,0); g.imageSmoothingEnabled=false;
    g.globalAlpha=1; g.globalCompositeOperation='source-over';
    g.drawImage(plate.frame,0,0,W,H);
    g.restore();
  }
  window.MenuArt={draw};
})();

