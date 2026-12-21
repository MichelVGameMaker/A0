// Catalogue isolé. Toutes les valeurs de séance sont fictives.
(() => {
  const icons = window.A0Icons;
  const {listCard, setRow} = window.App.components;
  const palette = [
    ['Page','#F4F4F4'],['Carte','#FFFFFF'],['Bord de carte','#E2E2E2'],
    ['Contrôle','#E8E8E8'],['Bord de contrôle','#D4D4D4'],['Sélection','#E6FAF8'],
    ['Accent','#02CCBA'],['Accent foncé','#006F66'],['Danger','#8B0000'],['Alerte','#F5A623'],
    ['Principal','#000000'],['Secondaire','#515151'],['Indication','#686868'],['Désactivé','#999999']
  ];
  const type = [
    ['Titre d’écran',19,700],['Titre de modale',18,700],['Titre de carte',17,600],
    ['Onglet actif · bouton · stepper',15,600],['Onglet · repos · tag',15,500],
    ['Série réalisée',16,600],['Série prévue · saisie',16,500],['Numéro réalisé',14,600],
    ['Historique · libellé',13,500],['Indicateur',13,600],['Texte secondaire',13,400],['Clavier numérique',20,700]
  ];
  const names = ['Séance et RPE','Boutons et saisie','Sélection et navigation','Cartes et modale','Clavier','Couleurs et typographie','Icônes et dimensions'];
  const root = document.createElement('dialog');
  root.id = 'a0Design';
  root.setAttribute('aria-labelledby','dsTitle');
  document.body.append(root);
  const arrow = new XMLSerializer().serializeToString(icons.icon('ChevronDown'));
  root.style.setProperty('--ds-arrow','url("data:image/svg+xml,'+encodeURIComponent(arrow)+'")');
  const find = s => root.querySelector(s);
  function open() {
    root.innerHTML = `
      <div class="dsHead"><button aria-label="Retour aux réglages" data-back></button>
        <h1 id="dsTitle">Design System</h1><small>v1</small></div>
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
          ${[['major','Confirmer'],['minor','Annuler'],['danger','Supprimer']].map(([role,label])=>
            '<div class="dsPair"><button class="btn '+role+'">'+label+'</button><button disabled class="btn '+role+'">'+label+'</button></div>').join('')}
          <div class="dsPair"><button class="btn major btn-add">Exercice</button><button class="btn minor btn-add">Série</button></div>
          <p>À droite, les trois actions désactivées. Maintiens un bouton pour tester l’appui.</p>
          <h2>Filtre et saisie</h2>
          <label>Matériel<select><option>Tout le matériel</option><option>Haltères</option><option>Barre</option></select></label>
          <label>Nom<input class="input" placeholder="Nom de l’exercice"></label>
          <label>Répétitions<input class="input" inputmode="numeric" value="-2" aria-invalid="true"></label>
          <small id="dsError">Saisis un entier positif.</small>
          <h2>Matériel · choix multiples</h2>
          <div class="dsGroup dsMulti">${['Barre','Haltères','Banc'].map((n,i)=>'<button class="tag" aria-pressed="'+(i===1)+'">'+n+'</button>').join('')}</div>
        </section>
        <section>
          <h2>Onglets</h2>
          <div class="dsGroup dsPills"><button aria-pressed="true">Séance</button><button aria-pressed="false">Exécution</button><button aria-pressed="false">Histo</button></div>
          <h2>Calendrier</h2>
          <div class="dsGroup dsDays">${['L','M','M','J','V','S','D'].map((d,i)=>'<button aria-pressed="'+(i===3)+'">'+d+'<br>'+(17+i)+'<span>'+(i===1?'●':i===5?'○':i===3?'—':'')+'</span></button>').join('')}</div>
          <p>● Réalisée　○ Prévue　— Aujourd’hui</p>
          <h2>Navigation basse</h2><div class="dsGroup dsNav"></div>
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
          <div class="dsKeys"></div>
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
      </div>
      <dialog class="modal modal-fixed modal-centered modal-standard" aria-labelledby="dsModalTitle">
        <form method="dialog" class="modal-form">
          <div class="modal-header"><div id="dsModalTitle" class="title modal-title">Aperçu de la routine</div></div>
          <div class="modal-body">Haut du corps · 4 exercices<p>Cette démonstration ne modifie aucune séance.</p></div>
          <div class="modal-footer"><button class="btn minor" value="cancel">Annuler</button><button class="btn major" value="ok">Confirmer</button></div>
        </form>
      </dialog>`;
    find('[data-back]').append(icons.icon('ChevronLeft'));
    find('[data-back]').onclick = () => root.close();
    const pages = find('#dsPages');
    pages.onchange = () => {
      root.querySelectorAll('section').forEach((el,i)=>el.hidden = i!==pages.selectedIndex);
      find('.dsScroll').scrollTop = 0;
    };
    pages.onchange();
    const modal = () => find('dialog').showModal();
    find('[data-modal]').onclick = modal;
    const filter = find('label select');
    filter.onchange = () => filter.classList.toggle('dsActive',filter.selectedIndex>0);
    const count = find('[aria-invalid]');
    count.setAttribute('aria-describedby','dsError');
    count.oninput = () => {
      const valid = /^[1-9]\d*$/.test(count.value);
      count.setAttribute('aria-invalid',String(!valid));
      find('#dsError').hidden = valid;
    };
    ['Dumbbell','CalendarDays','ChartLine'].forEach((name,i)=>{
      const b = document.createElement('button');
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
    root.querySelectorAll('.dsGroup').forEach(group=>{
      group.onclick = e=>{
        const b = e.target.closest('button');
        if(!b) return;
        const multi = group.classList.contains('dsMulti');
        if(!multi) group.querySelectorAll('button').forEach(x=>x.setAttribute('aria-pressed','false'));
        b.setAttribute('aria-pressed',String(b.getAttribute('aria-pressed')!=='true'));
        if(group.nextElementSibling?.id==='dsScale') scale(b===group.firstElementChild);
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
        add.onclick = () => rows.append(series(8,rows.children.length,false));
        card.append(description,rows,add);
      }
      find(target).append(card);
    }
    card('#dsWorkout','lever seated calf raise');
    card('#dsRoutine','haut du corps',true);
    card('#dsDemo','dumbbell lying external shoulder rotation');
    for(const name of ["ChevronLeft","ChevronRight","ChevronDown","ChevronUp","Settings","RefreshCw","Trash2","Wrench","Plus","Pencil","Target","Library","Database","Smartphone","CalendarDays","Repeat2","ChartLine","X","Compass","Dumbbell","ArrowLeft","Ellipsis","Info","Eye","CircleOff","Check","GripVertical","Link2Off","Delete","ArrowUp","ArrowDown","Keyboard","Pause","Play","ChartNoAxesCombined","Medal","Trophy","Weight","Sparkles","ClipboardList","BicepsFlexed","PersonStanding","Footprints","Flower2","Bike","HandFist","Waves","Mountain","Volleyball","Flame","Zap","Brain","House","BriefcaseBusiness","Goal","Trees","MapPin","RotateCcw"]) {
      const item = document.createElement('span');
      item.append(icons.icon(name),name);
      find('#dsIcons').append(item);
    }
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
      grid.append(b);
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
    const erase = grid.lastElementChild;
    erase.replaceChildren(icons.icon('Delete'));
    erase.setAttribute('aria-label','Effacer le dernier chiffre');
    render();
    root.showModal();
  }
  document.getElementById('openDesign').addEventListener('click',open);
})();
