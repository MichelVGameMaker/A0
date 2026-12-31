// Catalogue isolé. Toutes les valeurs de séance sont fictives.
(() => {
  const icons = window.A0Icons;
  const {listCard, setRow} = window.App.components;
  // La galerie affiche les valeurs effectives de la feuille applicative.
  const tokens = getComputedStyle(document.documentElement);
  const token = key => tokens.getPropertyValue('--'+key).trim();
  const palette = [
    ['Page','bodyBack'],['Carte','surface-card'],['Bord de carte','edge-card'],
    ['Contrôle','clickableBack'],['Bord de contrôle','clickableBord'],['Sélection','surface-selected'],
    ['Accent','emphase'],['Accent foncé','accent-dark'],['Danger','red'],['Alerte','alert'],
    ['Principal','black'],['Secondaire','ink-secondary'],['Indication','ink-indication'],['Désactivé','ink-disabled']
  ].map(([label,key])=>[label,token(key).toUpperCase()]);
  const type = [
    ['Titre d’écran','heading','bold'],['Titre de modale','dialog','bold'],['Titre de carte','card','semibold'],
    ['Onglet actif · bouton · stepper','control','semibold'],['Onglet · repos · tag','control','medium'],
    ['Série réalisée','set','semibold'],['Série prévue','set','medium'],['Saisie','base','medium'],
    ['Numéro réalisé','set-meta','semibold'],['Historique','set-history','medium'],['Libellé','small','medium'],
    ['Indicateur','small','semibold'],['Texte secondaire','small','regular'],['Clavier numérique','key','bold']
  ].map(([label,size,weight])=>[label,parseFloat(token('fs-'+size)),token('weight-'+weight)]);
  const names = ['Séance et RPE','Boutons et saisie','Sélection et navigation','Cartes et modale','Clavier','Couleurs et typographie','Icônes et dimensions','Icônes et menus','Cartes dépliables et valeurs','Graphiques'];
  const root = document.createElement('dialog');
  root.id = 'a0Design';
  root.setAttribute('aria-labelledby','dsTitle');
  document.body.append(root);
  const find = s => root.querySelector(s);
  // Follow the shared release preview without changing the selected value or click timing.
  const motion = new MutationObserver(changes => {
    for (const {target:to} of changes) {
      if (!to.matches('[data-tag-mode=mono] > .tag[data-release=on]')) continue;
      const group = to.parentElement;
      const from = group.querySelector('.selected');
      if (!from || from === to) continue;
      group.querySelector('.dsSlider')?.remove();
      const slider = document.createElement('span');
      slider.className = 'dsSlider';
      slider.setAttribute('aria-hidden','true');
      const dx = to.offsetLeft - from.offsetLeft;
      const dy = to.offsetTop - from.offsetTop;
      const distance = Math.hypot(dx,dy);
      if (!distance) continue;
      const frame = (offset, start = false) => ({
        transform:'translate(' + (start ? -dx : offset*dx/distance) + 'px,' +
          (start ? -dy : offset*dy/distance) + 'px)',
        width:(start ? from : to).offsetWidth + 'px',
        height:(start ? from : to).offsetHeight + 'px'
      });
      slider.style.left = to.offsetLeft + 'px';
      slider.style.top = to.offsetTop + 'px';
      group.append(slider);
      const animation = window.App.components.controls.playRebound(slider,
        [frame(0,true),frame(3),frame(-2),frame(1),frame(-.5),frame(0)]);
      const clear = () => slider.remove();
      if (animation) animation.finished.then(clear,clear);
      else clear();
    }
  });
  motion.observe(root,{subtree:true,attributes:true,attributeFilter:['data-release']});
  function open() {
    root.innerHTML = `
      <div class="dsHead"><button aria-label="Retour aux réglages" data-back></button>
        <h1 id="dsTitle">Design System</h1><small>v1.1</small></div>
      <select aria-label="Rubrique" id="dsPages">${names.map(n=>'<option>'+n+'</option>').join('')}</select>
      <div class="dsScroll">
        <p>Maquette interactive · Données fictives</p>
        <section>
          <div id="dsWorkout"></div>
          <p>Choisis une valeur pour voir le contour actif. Compare les séries réalisées et prévues.</p>
          <div class="dsGroup"><button aria-pressed="true">Réalisées</button><button aria-pressed="false">Prévues</button></div>
          <div class="session-card-sets" id="dsScale"></div>
        </section>
        <section>
          <h2>Actions</h2>
          ${[['major','Confirmer'],['minor','Confirmer'],['minor','Annuler'],['danger','Supprimer'],['major btn-add','Exercice'],['minor btn-add','Série']].map(([role,label])=>
            '<div class="dsPair"><button class="btn '+role+'">'+label+'</button><button disabled class="btn '+role+'">'+label+'</button></div>').join('')}
          <p>À droite, les actions désactivées. Maintiens un bouton, puis relâche pour voir la chute et les deux rebonds. Compare avec le sélecteur et les onglets.</p>
          <h2>Filtre et saisie</h2>
          <label for="dsMaterial">Matériel</label><select class="library-filter" id="dsMaterial"><option>Tout le matériel</option><option>Haltères</option><option>Barre</option></select>
          <label>Nom<input class="input" placeholder="Nom de l’exercice"></label>
          <label>Instructions<textarea class="input" rows="4" placeholder="Une étape par ligne"></textarea></label>
          <label>Répétitions<input class="input" inputmode="numeric" value="-2" aria-invalid="true"></label>
          <small id="dsError">Saisis un entier positif.</small>
          <h2>Exercices · choix multiples</h2>
          <label class="dsOption"><input type="checkbox" class="app-check" checked>Développé couché</label>
          <label class="dsOption"><input type="checkbox" class="app-check">Élévations latérales</label>
          <h2>Ajouter une routine · choix unique</h2>
          <div class="dsRadios" role="radiogroup" aria-label="Source des séries">
            <label class="dsOption"><input class="app-check" name="dsSource" type="radio" checked>Template</label>
            <label class="dsOption"><input class="app-check" name="dsSource" type="radio">RPE / 1RM</label>
            <label class="dsOption"><input class="app-check" name="dsSource" type="radio">Séance précédente</label>
          </div>
          <div class="dsRadios" role="radiogroup" aria-label="Durée">
            <label class="dsOption"><input class="app-check" name="dsDuration" type="radio" checked>20 min</label>
            <label class="dsOption"><input class="app-check" name="dsDuration" type="radio">40 min</label>
          </div>
          <h2>Exécution</h2>
          <div id="dsSymmetry" role="group" aria-label="Symétrie de l’exercice"></div>
          <h2>Note · choix unique</h2>
          <div id="dsRating" role="group" aria-label="Note sur 10"></div>
          <h2>Matériel · choix unique</h2>
          <div id="dsMono" class="tags mono" role="group" aria-label="Matériel · choix unique"></div>
          <h2>Matériel · choix multiples</h2>
          <div id="dsMulti" class="tags" role="group" aria-label="Matériel · choix multiples"></div>
        </section>
        <section>
          <h2>Onglets</h2>
          <div class="dsGroup dsPills"><button aria-pressed="true">Séance</button><button aria-pressed="false">Exécution</button><button aria-pressed="false">Histo</button></div>
          <h2>Calendrier</h2>
          <div class="dsGroup dsDays">${['L','M','M','J','V','S','D'].map((d,i)=>'<button aria-pressed="'+(i===3)+'">'+d+'<br>'+(17+i)+'<span>'+(i===1?'●':i===5?'○':i===3?'▲':'')+'</span></button>').join('')}</div>
          <p>● Réalisée　○ Prévue　▲ Aujourd’hui</p>
          <h2>Navigation basse</h2><div class="nav-strip dsNav"></div>
        </section>
        <section>
          <h2>Contenu</h2><article class="list-card">Volume de la séance<p>12 séries · 4 exercices</p></article>
          <h2>Navigation</h2><div id="dsRoutine"></div>
          <h2>Interaction par zone</h2><div id="dsDemo"></div>
          <button class="btn major full" data-modal>Tester la modale</button>
        </section>
        <section>
          <h2>Série en cours</h2><output id="dsValues"></output>
          <p>Utilise les steppers ou saisis la charge au clavier.</p>
          <p id="dsState" role="status">Série 1 sur 3</p>
          <div class="dsKeys"></div>
          <div class="dsPad inline-keyboard-content">
            <div class="inline-keyboard-grid"></div>
            <div class="inline-keyboard-actions"></div>
          </div>
          <button hidden class="btn minor full" id="dsReopen">Ouvrir le clavier</button>
        </section>
        <section>
          <h2>Palette</h2>
          ${palette.map(([n,c])=>'<div class="dsLine"><i style="background:'+c+'"></i>'+n+'<code>'+c+'</code></div>').join('')}
          <h2>Police système · px / graisse</h2>
          ${type.map(([n,s,w])=>'<div class="dsLine"><span style="font-size:'+s+'px;font-weight:'+w+'">'+n+'</span><code>'+s+' / '+w+'</code></div>').join('')}
        </section>
        <section>
          <h2>Lucide · 20 px · trait 2 px</h2><div id="dsIcons"></div>
          <h2>Espacements en pixels</h2>
          ${[2,4,6,8,12,16,24].map(n=>'<div class="dsLine"><b style="width:'+n+'px"></b>'+n+'</div>').join('')}
          <p>Contrôle 44 px · visible 42 px · pastille 20 px</p>
          <p>Rayons en pixels · cellule 6 · contrôle 10 · carte 12 · modale 16</p>
        </section>
        <section>
          <h2>Actions compactes</h2>
          <div class="dsTools"></div><output id="dsTool" aria-live="polite">Choisis une icône</output>
          <h2>Menus contextuels</h2>
          <button class="btn minor full" data-list>Actions de l’exercice</button>
          <button class="btn minor full" data-super>Composer un superset</button>
          <p id="dsFeedback" role="status"></p>
        </section>
        <section>
          <h2>Paramètres</h2>
          <label for="dsCycles">Nombre de cycles</label><select id="dsCycles"><option>2</option><option>3</option><option selected>4</option><option>5</option><option>6</option></select>
          <p>Touche l’en-tête pour déplier la carte. Les valeurs modifiées restent sur fond clair.</p>
          <div id="dsFold"></div>
        </section>
        <section>
          <h2>Graphique et périodes</h2>
          <div class="stats-subtitle" id="dsMetricSummary"></div>
          <div class="stats-chart-card">
            <div class="stats-chart" role="img" aria-label="Évolution fictive"><svg class="stats-chart-svg" viewBox="0 0 300 240" preserveAspectRatio="xMidYMid meet"><path class="stats-grid-line" d="M32 50H284 M32 100H284 M32 150H284"/><path class="stats-axis-line" d="M32 190H284"/><path class="stats-chart-line" id="dsChartLine" d="M32 150L95 120L158 135L221 75L284 60"/><text class="stats-axis-tick" x="32" y="210">Nov.</text><text class="stats-axis-tick" x="250" y="210">Déc.</text></svg></div>
            <div class="stats-tags-group stats-chart-periods"><div id="dsChartPeriods" class="tags mono" role="group" aria-label="Choisir la période"></div></div>
          </div>
          <p>Fiche exercice · périodes dans la carte.</p>
          <h2>Statistiques</h2>
          <div class="analysis-period tags mono" id="dsAnalysisPeriod" role="group" aria-label="Période d’analyse"></div>
          <p>Volume, Muscle et Exercice · période commune sous le titre. Série en lecture seule avec 1RM en dernière colonne.</p>
          <div id="dsVolumeSummary" class="stats-chart-card analysis-card"></div>
          <h2>Analyse de séance</h2>
          <div id="dsSessionReport"></div>
          <div id="dsAnalysisRow" class="analysis-session"></div>
        </section>
      </div>
      <dialog class="modal modal-fixed modal-centered modal-standard" aria-labelledby="dsModalTitle">
        <form method="dialog" class="modal-form">
          <div class="modal-header"><div id="dsModalTitle" tabindex="-1" autofocus class="title modal-title">Aperçu de la routine</div></div>
          <div class="modal-body">Haut du corps · 4 exercices<p>Cette démonstration ne modifie aucune séance.</p></div>
          <div class="modal-footer"><div class="modal-actions"><button class="btn minor" type="button" data-action="cancel" value="cancel">Annuler</button><button class="btn major" type="button" data-action="confirm" value="ok">Confirmer</button></div></div>
        </form>
      </dialog>`;
    find('[data-back]').append(icons.icon('ChevronLeft'));
    find('[data-back]').onclick = () => root.close();
    const pages = find('#dsPages');
    pages.selectedIndex = names.indexOf('Sélection et navigation');
    pages.onchange = () => {
      root.querySelectorAll('section').forEach((el,i)=>el.hidden = i!==pages.selectedIndex);
      find('.dsScroll').scrollTop = 0;
    };
    pages.onchange();
    window.App.TagGroup.symmetry(find('#dsSymmetry'));
    window.App.TagGroup.rating(find('#dsRating'), 5, ()=>{});
    new window.App.TagGroup(find('#dsMono'), {
      mode:'mono', columns:4, items:['Barre','Banc','Câble','Tapis']
    });
    new window.App.TagGroup(find('#dsMulti'), {
      mode:'multi', columns:3, items:['Barre','Haltères','Banc']
    }).setSelection('Haltères');
    const demoPoints = [62,64].map((value,id)=>({id,value,date:new Date(2026,11,7+7*id)}));
    window.App.stats.renderMetricSummary(find('#dsMetricSummary'),window.App.stats.metrics.orm,
      demoPoints,1,demoPoints[1].date);
    const periods = window.App.components.periodTags(find('#dsChartPeriods'), ['1 m.','3 m.','12 m.'], ([value])=>{
      const paths = {'1 m.':'M32 150L158 135L284 60','3 m.':'M32 150L95 120L158 135L221 75L284 60','custom':'M32 170L95 145L158 100L221 115L284 60','12 m.':'M32 180L95 160L158 120L221 85L284 60'};
      find('#dsChartLine').setAttribute('d',paths[value]);
    }, true, value => window.App.analysisWindow({days:{'1 m.':30,'3 m.':91,'12 m.':365}[value]}));
    periods.setSelection('3 m.');
    window.App.components.analysisPeriods(find('#dsAnalysisPeriod'), null, true).setSelection('Sem');
    find('#dsVolumeSummary').append(window.App.components.volumeSummary('Biceps',
      {sessions:11, sets:31}, {targetSessions:2, targetSets:10}, {observedDays:28, targetDays:28}));
    const chart = document.createElement('div');
    chart.className = 'stats-chart';
    chart.setAttribute('role','img');
    find('#dsVolumeSummary').append(chart);
    const start = window.App.addDays(window.App.startOfWeek(window.App.today()), -28);
    const range = window.App.analysisWindow(null, start, window.App.addDays(start,27));
    window.App.stats.plot({statsChart:chart, range, rangeDefinition:range.config,
      metricDefinition:{key:'sets',label:'Séries'}, usage:[],
      data:[6,10,7,8].map((value,i)=>({value,date:window.App.addDays(start,i*7)}))});
    const demoSession = weight => ({exercises:[{exercise_id:'demo', exercise_name:'Développé couché',
      sets:[{pos:1,done:true,reps:8,weight,rpe:8}]}]});
    window.App.components.renderSessionReport(find('#dsSessionReport'),window.App.stats.sessionReport(
      demoSession(62), [{date:'2026-12-07',session:demoSession(60)}],'2026-12-14'),new Date(2026,11,14));
    find('#dsAnalysisRow').append(setRow.card({done:true,reps:10,weight:30,rpe:8,rest:90},0,
      {readOnly:true,orm:window.App.calculateOrm(30,10)}));
    const modal = window.App.components.modalDialog.bind(find('.modal-standard')).open;
    find('[data-modal]').onclick = modal;
    root.querySelectorAll('select').forEach(window.App.components.controls.bindSelect);
    const count = find('[aria-invalid]');
    count.setAttribute('aria-describedby','dsError');
    count.oninput = () => {
      const valid = /^[1-9]\d*$/.test(count.value);
      count.setAttribute('aria-invalid',String(!valid));
      find('#dsError').hidden = valid;
    };
    ['Dumbbell','CalendarDays','ChartLine'].forEach((name,i)=>{
      const b = document.createElement('button');
      b.className='tab';
      b.setAttribute('aria-label',['Séance','Plan','Statistiques'][i]);
      b.setAttribute('aria-pressed',String(i===0));
      b.append(icons.icon(name,24));
      find('.dsNav').append(b);
    });
    function series(rpe,i,done) {
      const row = setRow.card({reps:12,weight:50,rpe,rest:80,done},i,{
        info:{sourceSet:{reps:10,weight:50},rpe},
        open(field) {
          root.querySelectorAll('.dsActiveCell').forEach(el=>el.classList.remove('dsActiveCell'));
          row.querySelector('[data-field="'+field+'"]').classList.add('dsActiveCell');
        }
      });
      return row;
    }
    function scale(done) {
      find('#dsScale').replaceChildren(...Array.from({length:11},(_,i)=>series(5+i/2,i,done)));
    }
    scale(true);
    root.querySelectorAll('.dsGroup, .dsNav').forEach(group=>{
      group.onclick = e=>{
        const b = e.target.closest('button');
        if(!b) return;
        group.querySelectorAll('button').forEach(x=>x.setAttribute('aria-pressed','false'));
        b.setAttribute('aria-pressed','true');
        if(group.nextElementSibling?.id==='dsScale') {
          const done = b===group.firstElementChild;
          const previous = find('#dsScale').firstElementChild;
          scale(done);
          if(done && previous.classList.contains('exec-set-planned')) setRow.completed(find('#dsScale').firstElementChild, {preview:true});
        }
      };
    });
    function card(target,title,nav=false) {
      const {card,row,body,end} = listCard.createStructure({clickable:nav,role:nav?'button':undefined});
      body.textContent = listCard.exerciseTitle(title);
      row.classList.add('dsTitleRow');
      if(nav) {
        end.append(icons.icon('ChevronRight'));
        card.tabIndex = 0;
        card.onclick = modal;
        card.onkeydown = e=>{if(['Enter',' '].includes(e.key)){e.preventDefault();modal();}};
      } else {
        const info = document.createElement('button');
        info.setAttribute('aria-label','Informations sur '+title);
        info.append(icons.icon('Info'));
        info.onclick = () => { description.hidden = !description.hidden; };
        end.append(info);
        const description = document.createElement('p');
        description.hidden = true;
        description.textContent = 'Répétitions · Charge · RPE · Repos · Historique';
        const rows = document.createElement('div');
        rows.className = 'session-card-sets';
        rows.append(series(5,0,true),series(8,1,true),series(8.5,2,false));
        const add = document.createElement('button');
        add.className = 'btn minor btn-add full';
        add.textContent = 'Série';
        add.setAttribute('aria-label','Ajouter une série');
        add.onclick = () => {
          const row = series(8,rows.children.length,false);
          rows.append(row);
          setRow.added(row);
        };
        card.append(description,rows,add);
      }
      find(target).append(card);
    }
    card('#dsWorkout','lever seated calf raise');
    card('#dsRoutine','haut du corps',true);
    card('#dsDemo','dumbbell lying external shoulder rotation');
    for(const name of ["Menu","ArrowLeft","ChevronLeft","ChevronRight","ChevronDown","ChevronUp","Settings","RefreshCw","Trash2","Wrench","Plus","Pencil","Target","Library","Database","Smartphone","CalendarDays","Repeat2","ChartLine","X","Compass","Dumbbell","ArrowLeft","Ellipsis","Info","Eye","CircleOff","Check","GripVertical","Link2Off","Delete","ArrowUp","ArrowDown","Keyboard","Pause","Play","ChartNoAxesCombined","Medal","Trophy","Weight","Sparkles","ClipboardList","BicepsFlexed","PersonStanding","Footprints","Flower2","Bike","HandFist","Waves","Mountain","Volleyball","Flame","Zap","Brain","House","BriefcaseBusiness","Goal","Trees","MapPin","RotateCcw"]) {
      const item = document.createElement('span');
      item.append(icons.icon(name),name);
      find('#dsIcons').append(item);
    }
    find('.dsDays button:nth-child(4)').setAttribute('aria-current','date');
    const badge = window.App.components.controls.actionBadge;
    root.querySelectorAll('.btn').forEach(badge);
    const toolNames = {ChevronLeft:'Retour',X:'Fermer',Ellipsis:'Plus d’actions',Info:'Détails de l’exercice',Settings:'Réglages',Pencil:'Modifier'};
    for(const [name,label] of Object.entries(toolNames)){
      const b = document.createElement('button');
      b.setAttribute('aria-label',label);
      b.append(icons.icon(name));
      b.onclick = ()=>find('#dsTool').textContent=label;
      find('.dsTools').append(b);
    }
    function menu(selection) {
      const dlg=document.createElement('dialog');
      dlg.className='dsMenu';
      dlg.setAttribute('aria-labelledby','dsMenuTitle');
      dlg.innerHTML='<h2 id="dsMenuTitle" tabindex="-1" autofocus>'+(selection?'Superset':'Actions de l’exercice')+'</h2>';
      const finish = message=>{
        find('#dsFeedback').textContent=message;
        dlg.close();
      };
      const actions=selection?['Développé couché','Rowing','Curl']:['Remonter','Descendre','Superset','Commenter','Dupliquer','Remplacer','Préremplir','Supprimer'];
      const symbols=['ArrowUp','ArrowDown','Link2Off','Pencil','Plus','Repeat2','ClipboardList','Trash2'];
      actions.forEach((action,i)=>{
        const item=document.createElement('button');
        item.className='modal-context-action'+(action==='Supprimer'?' is-danger':'');
        if(selection){
          item.append(action);
          const {palette,superset}=window.App.components.controls;
          superset(item,i===1?null:palette[i===0?0:1],i===0);
          item.onclick=()=>{
            const selected=item.getAttribute('aria-pressed')!=='true';
            superset(item,selected?palette[0]:null,selected);
          };
        } else {
          item.append(icons.icon(symbols[i]),action);
          badge(item);
          item.onclick=()=>{
            finish('Simulation · '+action);
            if(action==='Superset') menu(true);
          };
        }
        dlg.append(item);
      });
      const footer=document.createElement('div');
      footer.className='modal-actions';
      footer.innerHTML='<button class="btn minor">Annuler</button>';
      badge(footer.firstChild);
      footer.firstChild.onclick=()=>finish('');
      if(selection){
        const confirm=document.createElement('button');
        confirm.className='btn major';
        confirm.textContent='Confirmer';
        badge(confirm);
        confirm.onclick=()=>finish('Superset · '+([...dlg.querySelectorAll('[aria-pressed=true]')].map(x=>x.textContent).join(', ')||'Aucun exercice'));
        footer.append(confirm);
      }
      dlg.append(footer);
      dlg.onclose=()=>dlg.remove();
      root.append(dlg);
      window.App.components.modalDialog.show(dlg);
    }
    find('[data-list]').onclick=()=>menu(false);
    find('[data-super]').onclick=()=>menu(true);
    ['Mésocycle','Progression'].forEach((title,i)=>{
      const panel=document.createElement('article');
      panel.className='list-card';
      const head=document.createElement('button');
      head.className='dsFoldHead';
      const body=document.createElement('div');
      body.id='dsPanel'+i;
      function expand(on){
        window.App.components.controls.disclosure(head,body.id,on,title);
        body.hidden=!on;
      }
      head.onclick=()=>expand(body.hidden);
      expand(!i);
      for(const [name,step,unit] of [['Répétitions',1,''],['Charge',5,' %'],['RPE',0.5,''],['Repos',10,' s']]){
        body.append(window.App.components.controls.metricControl({
          optionIcon:n=>n>0?'ArrowUp':n<0?'ArrowDown':null,
          label:name, value:0, options:Array.from({length:12},(_,i)=>i-5),
          format:n=>(n>0?'+':'')+String(n*step).replace('.',',')+unit
        }));
      }
      panel.append(head,body);
      find('#dsFold').append(panel);
    });
    const values = [12,50,8,80];
    let entry = '';
    function render() {
      find('#dsValues').textContent = values[0]+' × '+(entry || values[1])+' · RPE '+values[2]+' · '+Math.floor(values[3]/60)+':'+String(values[3]%60).padStart(2,'0');
    }
    const grid = find('.dsKeys');
    const labels = ['Reps','Charge','RPE','Repos'];
    for(const name of labels) {
      const label = document.createElement('small');
      label.textContent = name;
      grid.append(label);
    }
    function key(text,action,step=false) {
      const b = document.createElement('button');
      b.className = 'inline-keyboard-key'+(step?' inline-keyboard-stepper':'');
      b.textContent = text;
      b.onclick = ()=>{action();render();};
      (step?grid:find('.inline-keyboard-grid')).append(b);
      return b;
    }
    for(const sign of [1,-1]) [1,2.5,0.5,10].forEach((amount,i)=>{
      const text = (sign>0?'+':'−')+amount+(i===3?'s':'');
      key(text,()=>{
        if(i===1) entry='';
        values[i] = Math.max(0,Math.min(i===2?10:9999,values[i]+sign*amount));
      },true).setAttribute('aria-label',labels[i]+' '+text);
    });
    for(const digit of '123456789.0⌫') key(digit,()=>{
      if(digit==='⌫') entry=entry.slice(0,-1);
      else if(entry.length<6 && !(digit==='.' && entry.includes('.'))) entry+=digit;
      values[1]=Number(entry)||0;
    });
    const numbers=find('.inline-keyboard-grid');
    const erase = numbers.lastElementChild;
    erase.replaceChildren(icons.icon('Delete'));
    erase.setAttribute('aria-label','Effacer le dernier chiffre');
    const editor=document.createElement('div');
    editor.className='inline-keyboard-grid';
    editor.dataset.layout='edit';
    editor.hidden=true;
    numbers.after(editor);
    const status=find('#dsState');
    let position=1,total=3;
    function updateOrder(){
      status.textContent='Série '+position+' sur '+total;
      editor.children[0].disabled=total===1;
      editor.children[1].disabled=position===1;
      editor.children[2].disabled=position===total;
    }
    ['trash','up','down'].forEach((name,i)=>{
      const b=document.createElement('button');
      b.className='inline-keyboard-key';
      b.dataset.key=name;
      b.setAttribute('aria-label',['Supprimer','Remonter','Descendre'][i]);
      b.append(icons.icon(['Trash2','ArrowUp','ArrowDown'][i]));
      window.App.components.controls.editKey(b,name);
      b.onclick=()=>{
        if(i===0) {
          position=Math.min(position,--total);
          find('.inline-keyboard-actions button').click();
        }
        else position+=i===1?-1:1;
        updateOrder();
      };
      editor.append(b);
    });
    updateOrder();
    function showKeys(on){
      grid.hidden=find('.dsPad').hidden=!on;
      find('#dsReopen').hidden=on;
    }
    find('#dsReopen').onclick=()=>showKeys(true);
    ['Mode édition','Prévu','Fait','Fermer'].forEach((label,i)=>{
      const action=document.createElement('button');
      action.className='inline-keyboard-action '+['','inline-keyboard-action--emphase-light','inline-keyboard-action--emphase','inline-keyboard-action--close'][i];
      action.textContent=label;
      action.onclick=()=>{
        if(!i){
          numbers.hidden=!numbers.hidden;
          editor.hidden=!numbers.hidden;
          action.textContent=editor.hidden?label:'Mode saisie';
        } else if(i===3) showKeys(false);
        else status.textContent='Série '+position+(i===1?' prévue':' réalisée');
      };
      find('.inline-keyboard-actions').append(action);
    });
    render();
    window.App.components.modalDialog.show(root);
  }
  document.getElementById('openDesign').addEventListener('click',open);
})();
