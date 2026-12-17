/* Ostatni sygnał · illustrated in pixels, natively at 32 px.
 * Feet on (x,y), +y south. These are costume masks, not a resampled illustration.
 * Facing in radians. gaitFrame is the distance-driven phase owned by game.js.
 */
(() => {
  'use strict';
  const UNIT = 2, SIDE = 40, LEFT = 20, BASE = 32, poses = new Map();
  const ink = {
    '#':'#110e1c','i':'#241b2a','W':'#fffbe2','w':'#f7edd1','q':'#b9bdbe','v':'#777e8a',
    // skin, sunward through shadow
    'f':'#ffda9d','s':'#efaa75','r':'#ba6850','n':'#713d3e','e':'#271823',
    // chestnut hair
    'H':'#e69b5c','h':'#995c3e','b':'#603932','a':'#452631','d':'#2e1b28',
    // cool bounced light, slate undersuit
    'c':'#80c2c2','l':'#66819a','t':'#495467','u':'#333449','k':'#242232',
    // canvas, leather, brass & yellow braided line
    'O':'#e4ad68','o':'#b1794d','P':'#835236','p':'#543635','j':'#382431',
    'F':'#ffef9a','Y':'#ffc958','y':'#e89628','m':'#a9582d'
  };
  const leon={...ink,L:'#c8cd86',M:'#96ae76',C:'#65846b',D:'#405950',S:'#29373a'};
  const iwa ={...ink,L:'#ffb16d',M:'#e98b50',C:'#c55d38',D:'#913b32',S:'#552432',
    H:'#eb9c57',h:'#bc6639',b:'#803c31',a:'#572832',d:'#351b2b'};
  // The cheek and a protruding ear are shifted in the side masks: these
  // are seen from above rather than a flat profile with the face flipped.
  const heads = [
    [
      '....Hhh..h..','..hhhbHhhbbh','.chhbbaahhbb','lhbbbhhbbbabh',
      'lbbaahbbbasba','baabbbbasfsa.','aaasrbasnbss.','.aasnassfes..',
      '.daarsfffefs.','..daanssfff..','...daarsfrn..','....dnnrss...'
    ],[
      '...hhh..h....','..hHhhbhhbb..','.chbbhhbbahh.','lbbhhbbahbbbh',
      'lbaabasbbasba','abbassfbasfsa','aasbnffasnbra','rsfefffffeffr',
      '.raeffsssesa.','..rsfffsffr..','...rsfnssr...','....nrrrn....'
    ],null,[
      '...hh..hh....','..hHhhbhhbh..','.chbbbhbbbhh.','chbhhbbhaabbh',
      'lbbaabbbbhbba','abaahbbaabba.','aabaabbabaaaa','rasbaabaaabrs',
      '.naaadbaaaan.','..addaadada..','...dadadda...','....nnnnn....'
    ]
  ];
  const headIwa = [
    [
      '....hhhbhhh..','..chhbhhbbbh.','.chhbbbbaaabh','lbbbaaaiiuuyY',
      'lbaaiiuutlYFW','aiiutbaaaaYFY','abasrbasnbsr.','aabsnassfes..',
      'adbsrsfffefs.','.daarsfsfff..','.daarrrsfrs..','..da.nnrss...'
    ],[
      '....hhhbbh...','..chhhbhbbbh.','.chhbbabbbbah','lhhbaaiyYuuaa',
      'lbbaiuyWFYuta','lbbaahmYYaaai','abbanbffsnbsr','abbafefsfefsr',
      'aabaaeffsessn','.abdssfssfs..','.dbaarsnss...','..d.nrsss....'
    ],[
      '....hhhhbbh..','..chbhhhhbbh.','.chbbhaabbbbh','lbaaiiiuabbbh',
      'lbiittttlaYFW','laaabbbbayYFY','abbaahbabbsr.','aabahbarfes..',
      'adbaabanfefs.','.daaaabsfff..','..da.aasfrs..','...a..arss...'
    ],[
      '....hhhbb....','..chhbhhbbhh.','.chhhbbhabbbh','chbbbahhbbaba',
      'laabbbaabbaaa','uiiaaabbaaaui','bbuuiiiiitubb','rbbaaabbbabba',
      '.nbbaaaabbba.','..aaadabbaa..','...aadbaada..','....nnn..da..'
    ]
  ];
  const jacket = [
    '.MMLLLMDC.','.CLMMMLMCD','DMMCSDDCSS','DCCSiDCCS#','SDCSiDCCS#',
    'SDDSpPSSD#','pSSSoooPS#','SDDSijDCS#','DCCCSDCSS.','CCDDSSDC..','SSSSSDS...'
  ];
  const open = [
    'LMLLLLLMLM','LMMrrnDMMC','CMCprrDCCS','DCMDkSDMCS','DCSDuSDCCS',
    'DSMStSDDCS','DSMpPOpjSS','CMCDk#SCSD','MCCSk#SCCS','CCDSk#SDCS','DSSS..SSSD'
  ];
  const rear = [
    'LMLMMMMMLC','CMMDCCDMMC','DCCDDDDCCD','MCDDDDDDCM','MCSSDDSSCM',
    'DCSDCCDSCD','DCSDDDDSCD','DSSSSSSSSD','MCCCMCCMCC','CDDDDDDDCD','SSSSSSSSSS'
  ];
  const pack = [
    '.cOOoOooooP.','lOoPooPooPop','loPPPPpPPPpp','tppjppjppjpj','.kktttuttuk.',
    '.ltuuuuttuk.','.tukkkkkkuk.','.tookuuoouk.','.uppkttppuk.','.kuuuuuuuk..','..kkkkkkk...'
  ];
  const sidePack = [
    '.cOOoP.','lOpooPp','lojPoPp','toppPpj','.ljjjj.','ltutuk.','tuuttk.',
    'tukkkk.','uPokuk.','upputk.','kkuuk..'
  ];
  const loop=[
    '.FYY.','FYmyY','Yy.mY','Yy.mY','ooOoo','Yy.mY','Yy.mY','yY.yY','.YFY.','..y..'
  ];
  const marker = ['F#.#Y','YF#FY','.YFY.','.#Y#.','..y..'];
  const gaits = [
    // Near and far foot reach, near/far lift and the body's vertical shift.
    [0,0,0,0,0], [5,-5,0,1,1], [1,-1,0,3,0], [-5,5,1,0,1], [-1,1,3,0,0]
  ];
  const stoop = [0,2,4,6,8];
  function build(woman,dir,index,knee,token) {
    const pal=woman?iwa:leon, data=new Array(SIDE*SIDE);
    const side=!(dir&1), back=dir===3, west=dir===2;
    const [f,b,lift,otherLift,bounce]=gaits[index];
    const down=stoop[knee], y=down+bounce;
    const step0=side&&index===0?1:f, step1=side&&index===0?-2:b;
    // Local geometry is authored facing E. Handedness is swapped independently
    // of mirroring, so the white bandage stays on the anatomical right hand.
    function dot(x,Y,col) { if(col!=='.')data[Y*SIDE+LEFT+(west?-1-x:x)]=col; }
    function bar(x,Y,w,h,col){
      for(let j=0;j<h;j++) for(let i=0;i<w;i++)dot(x+i,Y+j,col);
    }
    function mask(x,Y,rows) {
      rows.forEach((row,j)=>{for(let i=0;i<row.length;i++)dot(x+i,Y+j,row[i]);});
    }
    function bone(x0,y0,x1,y1,w,A,B,C) {
      const n=Math.max(Math.abs(x1-x0),Math.abs(y1-y0),1);
      for(let i=0;i<=n;i++){
        const X=Math.round(x0+(x1-x0)*i/n)-(w>>1),Y=Math.round(y0+(y1-y0)*i/n);
        bar(X,Y,w,2,C);bar(X,Y,w-1,2,B);dot(X,Y,A);
      }
    }
    function leg(step,rise,near) {
      const dx=side?0:near?3:-3;
      const footY=30-rise-(knee===4&&near?1:0);
      if(side){
        const hip=near?0:-1, toe=knee?(near?-knee-1:knee+1):step;
        const bend=knee?(near?2:toe+1):Math.round(step*.72)+rise;
        bone(hip,21+Math.round(down*.55),bend,25+Math.round(down*.28),4,near?'l':'t',near?'t':'u','k');
        bone(bend,25+Math.round(down*.28),toe,footY-1,4,near?'t':'u',near?'u':'k','k');
        mask(toe-2,footY-2,near?['lopP..','tPPooP','jppppj']:['pPPp..','pPpPpp','jjjjjj']);
      }else{
        const advance=(back?-1:1)*step;
        // From any viewpoint a landing foot touches the ground on this row.
        // Only the horizontal foreshortening is mirrored when facing away.
        const Y=footY;
        const toe=dx+(knee&&near?1:0);
        bone(dx,21+Math.floor(down*.5),toe,Y-2,4,advance<0?'t':'l',advance<0?'u':'t','k');
        if(advance>0||(!index&&near))bar(toe-2,Y-4,2,1,'l');
        mask(toe-2,Y-2,back?['tPpp','oppj','jjjj']:['toPp','oPPp','jppj']);
      }
    }
    function arm(near,right) {
      const sideSign=near?1:-1;
      const phase=near?f:b;
      const reach=side?-Math.round(phase*.92):0;
      const shoulder=side?(near?-1:3):sideSign*5;
      const carrying=side&&right&&token;
      const elbow=side?(carrying?shoulder+2:shoulder+Math.round(reach*.55)-1):sideSign*6;
      const wrist=side?(carrying?6+Math.round(reach*.2):shoulder+reach+1):sideSign*6;
      const delta=side?(carrying?1:Math.abs(reach)>>1):Math.round(phase*(back?-1:1)*.4);
      const handX=knee&&right? (side?5+Math.round(knee*1.75):back?6:-6+Math.round(knee*2.5)) :wrist;
      const handY=knee&&right?(back?21:21+Math.round(knee*1.75)):
        knee?22+Math.round(down*.3):21+y-delta;
      const sx=shoulder+(side?Math.floor(knee*.85):0),sy=14+y;
      const ex=knee&&right?Math.round((sx+handX)/2):elbow,ey=knee?Math.round((sy+handY)/2):18+y-Math.floor(delta/2);
      const dim=side&&!near;
      bone(sx,sy,ex,ey,4,dim?'C':'M',dim?'D':'C','S');
      bar(sx-1,sy,2,1,dim?'C':'L');
      if(!woman&&right){
        bar(sx-1,sy+2,2,2,'p');dot(sx-1,sy+2,'o');
      }
      bone(ex,ey,handX,handY,3,dim?'D':'M',dim?'S':'D','S');
      if(!woman&&right){
        mask(handX-2,handY-1,['qwwv','wwqq','qqwv','rsrn']);
      } else {
        mask(handX-1,handY,['orr','srn','rn.']);
      }
      if(token&&right)mask(handX+(!side&&!back&&!knee?-4:0),handY-4,marker);
    }
    const nearRight=side?!west:back;
    leg(step1,otherLift,false);
    leg(step0,lift,true);
    if(woman){
      for(let j=0;j<5;j++){
        const n=5+Math.floor(j/2),v=21+j+y;
        bar(-n,v,n*2,1,'S');bar(-n+1,v,n-2,1,'C');bar(1,v,n-2,1,'D');
        if(j<4)dot(-n+1,v,'M');
      }
    }
    if(side)arm(false,!nearRight);
    if(back){arm(false,!nearRight);arm(true,nearRight);}
    const lean=side?Math.floor(knee*.75):0;
    mask(-5+lean,12+Math.round(y*.86),side?jacket:back?rear:open);
    if(side){
      mask(-10+lean,11+Math.round(y*.75),sidePack);
      if(woman)mask(-8+lean,13+y,loop);
      if(knee>=2) {
        const hip=knee+1;
        bone(-1,23+knee,hip,21+knee,5,'l','t','k');
        bone(hip,21+knee,hip,28,4,'t','u','k');
        mask(hip-2,28,['topP..','tPPooP','jppppj']);
        dot(hip-2,22+knee,'c');
      }
      arm(true,nearRight);
    }else if(back){
      mask(-6,11+Math.round(y*.75),pack);
      if(woman)mask(-7,13+y,loop);
    }else{
      arm(true,nearRight);arm(false,!nearRight);
      if(woman)mask(2,13+y,loop);
    }
    // A downward glance precedes the weight shift; no scaling / interpolation.
    const headX=side?(index?2:1)+knee:0;
    mask(headX-6,1+y+(knee===1?1:0),(woman?headIwa:heads)[woman?dir:west?0:dir]);
    // The matte contour is connected and exactly one native pixel wide.
    const runs=[];
    for(let row=0;row<SIDE;row++){
      let color='',start=0;
      for(let x=0;x<=SIDE;x++){
        const j=row*SIDE+x;
        const C=x<SIDE?data[j]||((data[j-1]||data[j+1]||data[j-SIDE]||data[j+SIDE])?'#':''):'';
        if(C!==color){
          if(color)runs.push([pal[color],(start-LEFT)*UNIT,(row-BASE)*UNIT,(x-start)*UNIT]);
          color=C;start=x;
        }
      }
    }
    // Bake once in 1:1 grid space. Nearest-neighbour image sampling keeps
    // internal edges sharp even when the camera is at a fractional zoom.
    const sheet=typeof document!=='undefined'&&document.createElement?.('canvas');
    if(sheet){
      sheet.width=sheet.height=SIDE;
      const brush=sheet.getContext?.('2d');
      if(brush){
        brush.setTransform(1/UNIT,0,0,1/UNIT,LEFT,BASE);
        paint(brush,runs);
        return {sheet};
      }
    }
    return {runs};
  }
  function paint(ctx,runs) {
    ctx.fillStyle='#07051470';ctx.fillRect(-18,-6,36,8);ctx.fillRect(-12,-8,24,2);ctx.fillRect(-12,2,24,2);
    ctx.fillStyle='#080615a0';ctx.fillRect(-12,-4,24,4);
    for(const [color,X,Y,width] of runs){
      ctx.fillStyle=color;ctx.fillRect(X,Y,width,UNIT);
    }
  }
  function pose(a,s,time=s.time,isIwa=false) {
    const motion=s.motion!==false;
    const elapsed=motion&&!isIwa&&s.plantedAt!=null?(s.time??time)-s.plantedAt:Infinity;
    const kneel=elapsed>=0&&elapsed<.70;
    const knee=kneel?(elapsed<.08?1:elapsed<.15?2:elapsed<.23?3:elapsed<.48?4:elapsed<.56?3:elapsed<.64?2:1):0;
    const token=!isIwa&&(s.phase==='mark'||kneel&&elapsed<.32);
    const dir=Math.round((a.facing||0)/(Math.PI/2))&3;
    const gait=Number.isInteger(a.gaitFrame)?a.gaitFrame&3:null;
    const nearRight=dir===0||dir===3;
    const animated=motion&&a.moving&&!kneel;
    const walk=!animated?0:gait!==null?1+((gait+(nearRight?0:2))&3):
      Number.isInteger(a.poseFrame)?a.poseFrame:Number.isFinite(a.step)?1+(Math.floor(a.step/(Math.PI/2))&3):0;
    const plant=animated&&gait!==null?(gait===0?'right':gait===2?'left':null):null;
    return {dir,walk,knee,token,plant};
  }
  function draw(ctx,a,s,time,isIwa=false) {
    const {dir,walk,knee,token}=pose(a,s,time,isIwa);
    const id=(((Number(isIwa)*4+dir)*5+walk)*5+knee)*2+Number(token);
    let image=poses.get(id);
    if(!image){image=build(isIwa,dir,walk,knee,token);poses.set(id,image);}
    const x=Math.round(a.x/UNIT)*UNIT, y=Math.round(a.y/UNIT)*UNIT;
    ctx.save();
    if(image.sheet){
      ctx.imageSmoothingEnabled=false;
      ctx.drawImage(image.sheet,x-LEFT*UNIT,y-BASE*UNIT,SIDE*UNIT,SIDE*UNIT);
    }else{
      ctx.translate(x,y);paint(ctx,image.runs);
    }
    ctx.restore();
  }
  window.PixelActors=Object.freeze({draw,pose});
})();
