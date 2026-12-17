(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const screens = ['title', 'confirmNew', 'comic', 'play', 'dialogue', 'pause', 'death', 'victory'];
  const pages = [
    {
      src:'assets/prolog-manga-01.webp',
      alt:'Nocna odprawa. Tragarz Leon Sowa szuka śladu zaginionej ratowniczki Renaty Kani. Obiecał to jej córce, Poli. W punkcie łączności słucha starego nagrania i podpisuje zgłoszenie.',
      lines:[
        ['', '17 dni bez kontaktu.'],
        ['Iwa Rylska', 'To tylko nagranie.'],
        ['Radio · archiwum', 'Baza, tu Renata. Sprawdzam sektor.'],
        ['Leon Sowa · tragarz, ranga E', 'Obiecałem Poli.']
      ],
      bubbles:[
        ['17 dni bez\nkontaktu.', 'card', 4.3,3.5,18.3,5.75,3.9],
        ['Baza, tu Renata.\nSprawdzam sektor.', 'radio', 62,40.8,33.3,5.9,3.68,12],
        ['Leon Sowa\nRanga E', 'document', 58.2,80.0,16.6,4.2,2.92]
      ]
    },
    {
      src:'assets/prolog-manga-02.webp',
      alt:'Strona mangi. Iwa przekazuje Leonowi znacznik. Oboje przechodzą przez Bramę do ciemnego korytarza.',
      lines:[
        ['Iwa Rylska', 'Weź znacznik.'],
        ['Iwa', 'Nie schodź głębiej.'],
        ['Leon', 'Tylko do rozwidlenia.']
      ],
      bubbles:[['Nie schodź\ngłębiej.', '', 50,4.4,22.1,7.1,4.08,76]]
    }
  ];
  const controls = {
    keyboard:{interact:'E',accept:'Enter',move:'WASD lub strzałki · ruch',
      help:'WASD lub strzałki: ruch. E: interakcja. Enter lub spacja: dalej. Esc: pauza.',
      combat:'WASD – ruch  ·  przytrzymaj LPM lub J – seria  ·  Spacja – unik',
      battleHelp:'WASD lub strzałki: ruch. Mysz: kierunek ataku. LPM lub J: cięcie. Spacja: unik. Esc: pauza.'},
    touch:{interact:'',accept:'',move:'',
      help:'Przeciągnij drążek, żeby iść. Podejdź do celu i dotknij przycisku akcji. Dotykaj kwestii, by czytać dalej.',
      combat:'',
      battleHelp:'Lewy kciuk: ruch i kierunek cięcia. Prawy: Cięcie i Unik. Unikaj zamachu, potem uderz.'},
    gamepad:{interact:'A',accept:'A',move:'Lewy drążek · ruch',
      help:'Lewy drążek: ruch. A: interakcja lub dalej. B: wstecz. Menu: pauza. Krzyżak: wybór.',
      combat:'Lewy drążek – ruch  ·  Prawy – kierunek  ·  X – cięcie  ·  A – unik',
      battleHelp:'Lewy drążek: ruch. Prawy drążek: kierunek ataku. X: cięcie. A: unik. Menu: pauza.'}
  };
  const tutorialLabels = {move:'Rusz się',attack:'Wykonaj cięcie',dash:'Zrób unik'};
  const tutorialDevices = {
    keyboard:{move:'WASD lub strzałki.',attack:'J albo klik w kierunku cięcia.',dash:'Spacja. Wskaż kierunek ruchem.',skip:'T'},
    gamepad:{move:'Lewy drążek lub krzyżak.',attack:'X. Prawym drążkiem możesz celować.',dash:'A. Wskaż kierunek lewym drążkiem.',skip:'Y'},
    touch:{move:'Przeciągnij drążek po lewej.',attack:'Dotknij przycisku Cięcie.',dash:'Dotknij przycisku Unik.',skip:''}
  };
  const tutorialExamples = {
    keyboard:{move:['W','A','S','D','↑','↓'],attack:['J','LPM'],dash:['SPACJA']},
    gamepad:{move:['LEWY DRĄŻEK','KRZYŻAK'],attack:['X'],dash:['A']}
  };
  const tutorialTargets = {move:'joystick',attack:'attackButton',dash:'dashButton'};
  const menuHelp = {keyboard:'↑ ↓  Wybór   ·   Enter  Zatwierdź',gamepad:'Krzyżak  Wybór   ·   A  Zatwierdź',touch:''};
  let cueTarget = null;
  let cueSignature = '';
  let tutorial = null;
  let mode = '';
  let page = -1;
  let muted;
  let hasWalked = false;
  let wasInArena = false;
  const reader = $('readerScroll');
  const transcript = $('transcriptPanel');
  const transcriptToggle = $('transcriptToggle');
  function text(id, value) {
    const el = $(id);
    if (el.textContent !== value) el.textContent = value;
  }
  function changePage(index) {
    if (page === index) return;
    page = index;
    const p = pages[index];
    $('comic').dataset.page = String(index+1);
    $('comicImg').alt = p.alt;
    $('comicImg').src = p.src;
    text('folio', 'Strona ' + (index+1) + ' z ' + pages.length);
    const lines = p.lines.map(([speaker, line]) => {
      const li = document.createElement('li');
      if (speaker) {
        const label = document.createElement('b');
        label.textContent = speaker;
        li.append(label);
      }
      li.append(line);
      return li;
    });
    $('transcriptList').replaceChildren(...lines);
    $('bubbleLayer').replaceChildren(...p.bubbles.map(([content, type, x, y, w, h, font, tail]) => {
      const span = document.createElement('span');
      span.className = 'bubble ' + type;
      Object.assign(span.style,{left:x+'%',top:y+'%',width:w+'%',height:h+'%'});
      if (font) span.style.setProperty('--type',font+'cqw');
      if (tail) span.style.setProperty('--tail',tail+'%');
      span.textContent = content;
      return span;
    }));
    text('next',index === 0 ? 'Następna strona' : 'Wejdź do Bramy');
    text('back',index === 0 ? 'Okładka' : 'Wstecz');
    reader.scrollTop = 0;
    if (index === 0) {
      // Only fetch the second plate once the reader is open.
      const following = new Image();
      following.src = pages[1].src;
    }
  }
  function showTranscript(open, focus=false) {
    transcript.hidden = !open;
    reader.querySelector('.page').classList.toggle('hasTranscript',open);
    transcriptToggle.setAttribute('aria-expanded',String(open));
    if (open && focus) {
      const heading = $('transcriptHeading');
      heading.focus({preventScroll:true});
      heading.scrollIntoView({block:'nearest'});
    }
  }
  transcriptToggle.addEventListener('click',() => showTranscript(transcript.hidden,true));
  function scrollReader(delta) {
    if (mode === 'comic' && Number.isFinite(delta)) reader.scrollTop += delta;
  }
  function deviceChanged() {
    const m = controls[window.Input.device] || controls.keyboard;
    for (const kbd of document.querySelectorAll('kbd[data-kind]')) kbd.textContent = m[kbd.dataset.kind];
    text('movementHint',m.move);
    text('guide',wasInArena ? m.battleHelp : m.help);
    text('combatKeys',m.combat);
    const mainHint = menuHelp[window.Input.device] || '';
    text('menuHint',mainHint);
    $('menuHint').hidden = !mainHint;
    showTutorial(tutorial);
  }
  function placeTouchCue() {
    if (!cueTarget) return;
    const frame = $('play').getBoundingClientRect(), rect = cueTarget.getBoundingClientRect();
    const pointer = $('tutorialPointer');
    pointer.hidden = !rect.width || !rect.height;
    if (pointer.hidden) return;
    pointer.style.left = (rect.left - frame.left + rect.width/2) + 'px';
    pointer.style.top = Math.max(5,rect.top - frame.top - 39) + 'px';
  }
  function paintTutorialCue(lesson,device) {
    const target = lesson && device === 'touch' ? $(tutorialTargets[lesson.step]) : null;
    if (cueTarget !== target) {
      cueTarget?.classList.remove('tutorial-target');
      cueTarget = target;
      cueTarget?.classList.add('tutorial-target');
    }
    const pointer = $('tutorialPointer');
    pointer.hidden = !target;
    if (target) {
      pointer.dataset.for = target.id;
      placeTouchCue();
    } else {
      delete pointer.dataset.for;
    }
    const labels = lesson && tutorialExamples[device]?.[lesson.step];
    $('tutorialDemo').hidden = !labels;
    const signature = labels ? device + ':' + lesson.step : '';
    if (signature === cueSignature) return;
    cueSignature = signature;
    $('tutorialCaps').replaceChildren(...(labels||[]).map((label,i) => {
      const key = document.createElement('kbd');
      key.className='tutorialKey' + (label.length>2?' broad':'');
      key.style.setProperty('--hint-delay',(i*.095)+'s');
      key.textContent=label;
      return key;
    }));
  }
  window.addEventListener('resize',placeTouchCue,{passive:true});
  function showTutorial(lesson) {
    tutorial = lesson;
    const visible = mode === 'arena' && !!lesson;
    const device = window.Input.device || 'keyboard';
    const panel = $('tutorialPanel');
    panel.hidden = !visible;
    if (mode === 'arena') $('combatKeys').hidden = visible;
    paintTutorialCue(visible?lesson:null,device);
    if (!visible) {delete panel.dataset.lesson;return;}
    panel.dataset.lesson = lesson.step;
    const hints = tutorialDevices[device] || tutorialDevices.keyboard;
    text('tutorialCount','Samouczek ' + lesson.index + '/' + lesson.total);
    text('tutorialTask',tutorialLabels[lesson.step]);
    text('tutorialKeys',hints[lesson.step]);
    $('tutorialSkipKey').hidden = !hints.skip;
    text('tutorialSkipKey',hints.skip);
  }
  function updateSound(silent) {
    if (muted === silent) return;
    muted = silent;
    const label = silent ? 'Włącz dźwięk' : 'Wycisz dźwięk';
    for (const btn of document.querySelectorAll('.sound')) {
      btn.setAttribute('aria-label',label);
      btn.title = label;
      btn.querySelector('use').setAttribute('href',silent ? '#silent' : '#volume');
    }
    $('soundPause').querySelector('span').textContent = label;
    text('soundLabel',label);
  }
  function show(next) {
    if (mode === next) return;
    window.Input.releaseStick();
    window.Input.releaseCombat?.();
    document.activeElement?.blur?.();
    mode = document.body.dataset.mode = next;
    const combat = mode === 'arena';
    $('title').inert = mode === 'confirmNew';
    screens.forEach(id => {
      $(id).hidden = !(id === mode || (id === 'title' && mode === 'confirmNew') || (id === 'death' && mode === 'dead') ||
        (id === 'play' && (combat || mode === 'dialogue')));
    });
    for (const id of ['combatHUD','combatControls','combatKeys']) $(id).hidden = !combat;
    $('arenaHint').hidden = $('counterCue').hidden = true;
    if (!combat) tutorial = null;
    $('play').querySelector('.goal').hidden = combat;
    $('game').setAttribute('aria-label',mode === 'title' || mode === 'confirmNew' ?
      'Pikselowa Wartownia 17, noc nad wejściem do Bramy' : combat ?
      'Arena za rozwidleniem Bramy. Gra 2D z widokiem z góry.' :
      'Podziemny korytarz za Bramą, widok z góry');
    if (mode === 'title') { page = -1; hasWalked = wasInArena = false; showTranscript(false); }
    if (combat) wasInArena = true;
    if (mode === 'confirmNew') $('confirmNewCancel').focus({preventScroll:true});
    if (mode === 'dead') $('retry').focus({preventScroll:true});
    if (!combat) $('wardenBar').hidden = true;
    deviceChanged();
  }
  function waypoint(s) {
    // Signal received: the first waypoint past the fork is a walkable threshold.
    const el = $('waypoint');
    const target = s.phase === 'meet' ? s.iwa : s.phase === 'mark' ? s.marker : s.phase === 'exit' ? s.exit : null;
    if (!target || s.interact) { el.hidden = true; return; }
    const v = s.view;
    const x = (target.x - v.x) * v.zoom;
    const y = (target.y - v.y - (s.phase === 'meet' ? 45 : 10)) * v.zoom;
    el.hidden = x > 0 && x < v.width;
    if (el.hidden) return;
    el.classList.toggle('left', x <= 0);
    el.style.top = Math.min(v.height - 135, Math.max(92, y)) + 'px';
  }
  function attr(node,name,value) {
    const v = String(value);
    if (node.getAttribute(name) !== v) node.setAttribute(name,v);
  }
  function renderCombat(c) {
    if (!c) return;
    $('play').dataset.phase = 'combat';
    for (const id of ['movementHint','interact','waypoint','caption']) $(id).hidden = true;
    const max = Math.max(1,c.maxHp);
    const hp = Math.max(0,Math.min(max,c.hp));
    const k = Math.round(hp * 100 / max);
    attr($('health'),'aria-valuemax',max);
    attr($('health'),'aria-valuenow',hp);
    $('health').classList.toggle('low',k <= 27);
    $('healthFill').style.transform = 'scaleX(' + k/100 + ')';
    text('healthText',Math.ceil(hp) + ' / ' + max);
    const boss=c.stage==='boss'||!!c.chief, enemy=c.enemies?.[0];
    $('wardenBar').hidden=!boss;
    if(boss){
      const ratio=enemy.hp/enemy.maxHp;
      text('wardenName',(c.chief||'Strażnik przekaźnika')+'  ·  '+(c.stage==='heart'&&ratio<=.25?'III':ratio<=.5?'II':'I')+'  ·  '+enemy.hp);
      $('wardenLife').style.transform='scaleX('+ratio+')';
    }
    text('hunter', c.level ? 'Leon · E · Poz. '+c.level : 'Leon · ranga E');
    text('enemyCount',boss?'Kontra po uniku':c.stage==='relay'?'Stacja nasłuchu':c.stage==='trial'?c.kills+' / 3  ·  '+c.xp+' / 100 PD':'Pokonani ' + c.kills + ' / ' + c.total);
    $('zoneLabel').hidden=!c.location||c.age>3;
    text('zoneLabel',(c.wave?'Fala '+c.wave+'  /  ':'')+(c.location||'')+'   ·   '+c.xp+' PD');
    const armed=!!c.gear?.[0]&&c.level>=3, cd=Math.ceil(c.pulse||0);
    $('shadowButton').hidden=!c.shadow;
    const wait=Math.ceil(c.shadowCD||0);
    text('shadowButton',wait?wait+' s':'Cień');
    $('shadowButton').classList.toggle('cooling',wait>0);
    $('pulseButton').hidden=!armed;
    if(armed){
      text('pulseButton',cd?cd+' s':'Impuls');
      $('pulseButton').classList.toggle('cooling',cd>0);
      const key=window.Input.device==='gamepad'?'Y':window.Input.device==='touch'?'':'K';
      text('enemyCount',(c.wave?'Fala '+c.wave:boss?(c.echo>0?'Echo':c.challenge?'Rewanż':'Boss'):c.kills+'/'+c.total)+' · '+key+' Impuls '+(cd?cd+' s':'✓'));
    }
    if(c.shadow){
      const key=window.Input.device==='gamepad'?'RB':window.Input.device==='touch'?'':'Q';
      text('enemyCount',(c.wave?'F'+c.wave+' · ':'')+(window.Input.device==='gamepad'?'Y ':window.Input.device==='touch'?'Impuls ':'K ')+(cd?cd+' s':'✓')+'  ·  '+key+' Cień '+(wait?wait+' s':'✓'));
    }
    const counter = c.attack?.counter ? 'Kontra!' : c.counter > 0 ? 'Idealny unik. Teraz kontra!' : '';
    $('counterCue').hidden = !counter;
    text('counterCue',counter);
    showTutorial(c.tutorial);
    const hint = !c.stage && c.activeAge >= 3.6 && c.activeAge < 9
      ? 'Unik tuż przed ciosem otwiera kontrę.' : c.hint || '';
    $('arenaHint').hidden = !!c.tutorial || !!counter || !hint;
    text('arenaHint',hint);
    const untilDash = Math.max(0,+c.dashCooldown || 0);
    $('dashButton').classList.toggle('recharging',untilDash > .035);
    $('dashRefill').style.transform = 'scaleX(' + Math.max(0,1-untilDash/(.88-.13*(c.build?.[2]||0)-(c.level>=4?.10:0))).toFixed(2) + ')';
  }
  // Keep the luminous pointers, keyboard focus and actual Enter/A target in sync.
  const titleChoices = ['newGame','loadGame','soundTitle'];
  function selectTitle() {
    const focused=document.activeElement?.id;
    const selected=titleChoices.includes(focused) && !$(focused).disabled ?
      focused : $('loadGame').disabled ? 'newGame' : 'loadGame';
    if ($('title').dataset.choice!==selected) $('title').dataset.choice=selected;
  }
  for (const id of titleChoices) {
    const option=$(id);
    option.addEventListener('focus',() => {
      const before=$('title').dataset.choice;
      selectTitle();
      if (mode==='title' && before && before!==$('title').dataset.choice) window.Game?.action('menuSelect');
    });
    option.addEventListener('pointermove',event=>{
      if (event.pointerType==='mouse' && mode==='title' && !option.disabled &&
          document.activeElement!==option) option.focus({preventScroll:true});
    });
  }
  function renderSave(save) {
    const load=$('loadGame');
    if (load.disabled !== !save?.available) load.disabled = !save?.available;
    selectTitle();
    text('saveLocation',save?.label || 'Brak zapisu');
    const note=save?.notice || (save?.sessionOnly ? 'Zapis dostępny tylko w tej karcie.' : '');
    $('saveNotice').hidden=!note;
    text('saveNotice',note);
    const saved=save?.label;
    text('confirmCopy',saved ? 'Nowa gra zastąpi zapis: ' + saved + '.'
      : 'Nowa gra zastąpi poprzedni zapis w tej przeglądarce.');
  }
  function render(s) {
    show(s.mode);
    updateSound(!!s.muted);
    if (mode === 'title' || mode === 'confirmNew') renderSave(s.save);
    const canLeave=!!s.combat?.gear?.[0]&&!s.combat.wave&&!s.combat.challenge;
    $('deadAtlas').hidden=mode!=='dead'||!canLeave;
    $('pauseAtlas').hidden=mode!=='pause'||!canLeave;
    if(mode==='dead'){
      const n=s.combat?.wave;
      text('deathHeading',n?'Fala '+n+' • rekord '+s.combat.record:'Leon upadł');
      text('retry',n?'Zacznij od fali 1':'Spróbuj ponownie');
    }
    if(mode==='pause'){
      const c=s.combat;
      $('loadout').hidden=!c?.level;
      if(c?.level){
        const weapon=['Nóż','Tasak','Bliźniacze ostrza'][c.gear?.[0]||0];
        const rune=['',' · Odnowa',' · Więź'][c.gear?.[1]||0];
        text('loadout',[c.location||s.objective,'Poz. '+c.level+'   /   '+c.xp+' PD   /   Ranga E',
          weapon+rune,'Siła +'+c.build[0]+'   •   Życie +'+c.build[1]+'   •   Zręczność +'+c.build[2],
          c.gear?.[0]?(c.level>=3?'Impuls (K / Y) • 36 obrażeń co '+(c.level>=7?3:4)+' s':'Impuls • od poziomu 3'):'',
          c.shadow?'Dzwonnik'+(['',' + Ogar',' + Oko'][c.ally||0])+' (Q / RB) • 4 s, odnowienie 9 s':''].join('\n'));
      }
    }
    if (mode === 'comic') changePage(s.comicPage);
    if (mode === 'arena') {
      renderCombat(s.combat);
    } else if (mode === 'play') {
      hasWalked ||= !!s.player.moving;
      $('movementHint').hidden = hasWalked || !!s.interact || s.phase !== 'meet';
      text('objective',s.objective);
      $('interact').hidden = !s.interact;
      if (s.interact && $('interact').querySelector('span').textContent !== s.interact) {
        $('interact').querySelector('span').textContent = s.interact;
        $('interact').querySelector('use').setAttribute('href',s.phase === 'mark' ? '#marker' : '#talk');
      }
      $('caption').hidden = !s.caption;
      text('caption',s.caption || '');
      $('play').dataset.phase = s.phase;
      waypoint(s);
    } else if (mode === 'dialogue' && s.dialogue) {
      const d = s.dialogue;
      text('speaker',d.speaker);
      text('line',d.line);
      text('advanceLabel',d.index+1 === d.total ? 'W drogę' : 'Dalej');
    } else if (mode === 'victory' && s.combat) {
      const c=s.combat,stage=c.stage||'victory', options={
        army:['Cień ogara · +4 obrażenia na uderzenie','Cień Oka · +2 PŻ na uderzenie'],
        forge:['Tasak · szeroki łuk i większy zasięg','Bliźniacze ostrza · szybsza seria'],
        camp:['Odnowa · impuls leczy 14 PŻ','Więź · cień zadaje 11 zamiast 6 obrażeń']
      }[stage],choose=!!options||c.points>0;
      const map=stage==='atlas';
      $('atlas').hidden=!map;$('storyCard').hidden=map;
      $('atlasExit').hidden=!map;
      $('victory').dataset.scene=stage;
      $('epilogue').hidden=stage!=='home';
      for(let i=0;i<7;i++)$('pin'+i).hidden=!map;
      if(map){
        for(const id of ['power','life','agility','leaveArena','challenge','chapterMenu','waves'])$(id).hidden=true;
        const done=c.gates.filter(g=>g.done).length;
        text('atlasLevel','Poz. '+c.level+'  ·  '+c.xp+' PD  ·  '+done+' / 7');
        text('atlasHelp',done<3?'Wybierz loch. Ukończ trzy pierwsze, aby otworzyć próbę klasy. Impuls od poz. 3 (K / Y).':done===3?'Poz. 4 • szybszy unik. Pokonaj Dzwonnika, aby zdobyć cień.':done<6?'Zabezpiecz Archiwum i Trzy kotwy. Przyzwij cień klawiszem Q lub RB.':'Poz. 7 • Impuls co 3 s. Przejście do Serca Bramy otwarte.');
        c.gates.forEach((g,i)=>{
          const btn=$('pin'+i);
          btn.disabled=!g.open||g.done;
          btn.dataset.state=g.done?'done':g.open?'ready':'locked';
          text(btn.id,g.rank+' · '+g.name+'\n'+(g.done?'✓ Zdobyto':g.open?'+'+g.reward+' PD':'Zamknięte'));
        });
        if($('victory').dataset.page!=='atlas'+done||document.activeElement===document.body){
          $('victory').dataset.page='atlas'+done;
          const first=c.gates.findIndex(g=>g.open&&!g.done);
          $(first<0?'atlasExit':'pin'+first).focus();
        }
        return;
      }
      const pages={
        fall:['Stacja nasłuchu   /   00:17','Ostatni oddech','Na obudowie nadajnika Leon dostrzega podpis Renaty. Strop pęka. Iwa krzyczy jego imię. Pod gruzem serce Leona uderza jeszcze raz i zamiera. W słuchawce zostaje tylko szum.','Dalej'],
        army:['System   /   Poziom 6   /   Wydobycie','Drugi cień','Dwie sylwetki unoszą się nad polem walki. Wybierz jedną. Od teraz obaj sprzymierzeńcy odpowiedzą na ten sam rozkaz.',''],
        classTrial:['System   /   Poziom 5   /   Zmiana klasy','Władca ech','Cień pokonanego Dzwonnika drży na posadzce. Wyciągnij go z pancerza. Gdy wypowiesz rozkaz, będzie walczył u twojego boku przez 4 sekundy. Przyzwanie: Q, RB lub Cień.','Powstań • wydobądź cień'],
        victory:['Za śluzą','Przejście oczyszczone','Iwa: „Słyszysz? Dwa krótkie, jeden długi. Ten dźwięk dochodzi ze stacji. Sprawdzę linę. Ty znajdź nadajnik.”','Wejdź do stacji'],
        awakening:['System  /  Puls utracony','Druga szansa','W ciemności przed Leonem otwiera się błękitne okno. „Śmierć potwierdzona. Spełniasz warunki. Czy chcesz zostać Graczem? Przyjęcie przywróci ci życie. Pierwsze zadanie: pokonaj trzy ogary.”','Przyjmij próbę'],
        stats:['System  /  +100 PD  /  Poziom 2','Próba ukończona',choose?'Rozdaj punkty atrybutów. Pozostało: '+c.points+'. Każdy wybór zapisuje się od razu.':'Siła +'+c.build?.[0]+'  ·  Życie +'+c.build?.[1]+'  ·  Zręczność +'+c.build?.[2]+'. Idealny unik otwiera kontrę. Po ciosie Strażnika zaatakuj odsłonięty rdzeń.','Idź do warsztatu'],
        end:['Przekaźnik  /  +150 PD  /  Poziom '+c.level,'Ostatni sygnał','Strażnik osuwa się na posadzkę. W pamięci przekaźnika jest nagranie sprzed dwóch dni. Renata: „Odcięłam dolny tunel. Wyprowadziłam rannych szybem szóstym”. Leon chwyta radio. „Iwa, mamy trop. Wracamy po ekipę.”',c.gear?.[0]?'Mapa Bram':'Wróć do Wartowni'],
        forge:['Akt II   /   Wartownia 17','Wybierz broń','Iwa kładzie na stole dwie bronie. „Twój nóż ledwo trzyma się rękojeści. Weź jedną. Zjeżdżamy szóstką”. Przytrzymaj atak, żeby ciąć seriami. Od poziomu 3 Impuls uderza dookoła co 4 s. Użyj K, Y lub przycisku Impuls.',''],
        camp:['Akt III   /   650 PD   /   Poziom 5','Ślad na bandażu','W izbie pachnie jodyną. Na bandażu ktoś narysował trzy kotwy i dopisał: „Trzymają przejście. R.K.”. Z pękniętego dzwonu wypadają dwie runy. W rękojeści jest miejsce na jedną.',''],
        voice:['Kanał 06   /   Poziom 7','Głos po drugiej stronie','„Trzymaj linę!” Leon poznaje głos z nagrania. „Pani Renato? Pola czeka”. Zapada cisza. „To ty przyniosłeś jej moje radio? Słuchaj. Kiedy serce uderzy, odskocz. Pod stopami zostanie drugie uderzenie”.','Przetnij więź Bramy'],
        home:['Koniec kampanii   /   1250 PD   /   Poziom 8','Po drugiej stronie','Iwa ciągnie linę. Najpierw z mroku wyłania się dłoń Renaty, potem jej twarz. W Wartowni Pola naciska nadawanie dwa razy krótko i raz długo. Tym razem odpowiedź słyszy za plecami. „Jestem, mała”. Leon odkłada radio. Na ekranie gaśnie ostatnie zadanie.','Menu główne']
      };
      const [label,title,body,button]=pages[stage];
      text('chapterLabel',label);text('victoryHeading',title);text('victoryText',body);
      text('leaveArena',button);
      $('attributes').hidden=!choose;$('leaveArena').hidden=choose;$('chapterMenu').hidden=stage==='home';$('challenge').hidden=stage!=='home';
      ['power','life','agility'].forEach((id,i)=>{
        $(id).hidden=!choose||!!options&&i===2;
        if(options){text(id,options[i]||'');return;}
        if(choose)text(id,['Siła · +2 do ciosu','Życie · +18 PŻ','Zręczność · szybszy ruch i unik'][i]+'  ['+c.build[i]+']');
      });
      $('waves').hidden=stage!=='home';
      if(stage==='home')text('waves','Wieża bez końca   ·   Rekord fal: '+c.record);
      const screen=stage+choose;
      if($('victory').dataset.page!==screen||!document.activeElement||document.activeElement===document.body){
        $('victory').dataset.page=screen;
        $(choose?'power':'leaveArena').focus({preventScroll:stage==='home'});
        $('victory').scrollTop=0;
      }
    }
  }
  for (const btn of document.querySelectorAll('button[data-action]')) {
    btn.addEventListener('click',() => {
      if (!btn.disabled && !btn.closest('[hidden], [inert]')) window.Game?.action(btn.dataset.action);
    });
  }
  deviceChanged();
  window.UI = {render,deviceChanged,scrollReader};
})();
