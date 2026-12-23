(() => {
  const palette = Object.freeze(['#0f62fe','#ff7d00','#8a3ffc','#198038','#d12771','#005d5d','#a56eff']);
  function superset(item, color, selected) {
    item.classList.add('superset-item');
    item.style.setProperty('--group-color', color || 'transparent');
    item.setAttribute('aria-pressed',String(selected));
    item.classList.toggle('selected',selected);
  }
  function editKey(button,key) {
    if (!['trash','up','down'].includes(key)) return;
    button.dataset.tall='true';
    if (key==='trash') {
      button.classList.add('inline-keyboard-key--danger');
      actionBadge(button);
    }
    else button.dataset.wide='true';
  }
  const badges = new Map([
    ['Confirmer', ['confirm', 'Check']],
    ['Annuler', ['cancel', 'X']],
    ['Supprimer', ['delete', 'Trash2']]
  ]);
  function actionBadge(button) {
    const badge = badges.get(button.textContent.trim() || button.getAttribute('aria-label'));
    if (!badge || button.querySelector('.action-disc')) return;
    const [role, icon] = badge;
    const disc = document.createElement('span');
    disc.className = 'action-disc ' + role + '-disc';
    disc.setAttribute('aria-hidden', 'true');
    disc.append(window.A0Icons.icon(icon, 16));
    button.querySelector(':scope > .a0-icon')?.remove();
    button.prepend(disc);
  }
  function metric(button,label,text,value) {
    const title=document.createElement('span');
    title.textContent=label;
    const amount=document.createElement('strong');
    amount.textContent=text;
    button.replaceChildren(title,amount,window.A0Icons.icon('ChevronDown',16));
    button.classList.toggle('is-modified',Boolean(Number(value)));
  }
  let nextMenuId = 0;
  let closeOpenMenu;
  document.addEventListener('pointerdown', event => closeOpenMenu?.(event.target), true);

  function metricControl({label, value, options, format, onSelect, normalize = n => n}) {
    const wrapper = document.createElement('div');
    wrapper.className = 'metric-control';
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'metric-control-button';
    const menu = document.createElement('div');
    menu.className = 'metric-control-menu';
    menu.id = 'metric-options-' + (++nextMenuId);
    menu.setAttribute('role','group');
    menu.setAttribute('aria-label',label);
    button.setAttribute('aria-controls',menu.id);
    button.setAttribute('aria-expanded','false');
    wrapper.append(button,menu);

    function close(target) {
      if (target && wrapper.contains(target)) return;
      menu.classList.remove('is-open','opens-up');
      button.setAttribute('aria-expanded','false');
      if (closeOpenMenu === close) closeOpenMenu = null;
    }
    function render() {
      metric(button,label,format(value),value);
      options.forEach((n,i) => menu.children[i].setAttribute('aria-pressed',String(n === Number(value))));
    }
    for (const n of options) {
      const option = document.createElement('button');
      option.type = 'button';
      option.className = 'metric-control-option';
      option.textContent = format(n);
      option.onclick = () => {
        value = normalize(n);
        render();
        close();
        button.focus({preventScroll:true});
        onSelect?.(value);
      };
      menu.append(option);
    }
    button.onclick = event => {
      event.stopPropagation();
      if (menu.classList.contains('is-open')) return close();
      closeOpenMenu?.();
      closeOpenMenu = close;
      menu.classList.add('is-open');
      button.setAttribute('aria-expanded','true');
      const rect = button.getBoundingClientRect();
      const bounds = wrapper.closest('.modal-body,.dsScroll,.content')?.getBoundingClientRect();
      const below = (bounds?.bottom ?? innerHeight) - rect.bottom;
      const above = rect.top - (bounds?.top ?? 0);
      const up = below < 220 && above > below;
      menu.classList.toggle('opens-up',up);
      menu.style.maxHeight = Math.max(66,Math.min(210,(up ? above : below)-8)) + 'px';
      const current = menu.querySelector('[aria-pressed=true]');
      menu.scrollTop = current ? current.offsetTop - menu.clientHeight / 2 + current.offsetHeight / 2 : 0;
    };
    wrapper.onkeydown = event => {
      if (event.key === 'Escape' && menu.classList.contains('is-open')) {
        event.preventDefault();
        event.stopPropagation();
        close();
        button.focus({preventScroll:true});
      }
    };
    wrapper.onfocusout = event => {
      if (event.relatedTarget) close(event.relatedTarget);
    };
    render();
    return wrapper;
  }

  function disclosure(header, panelId, expanded, content) {
    header.type = 'button';
    header.classList.add('meso-card__header');
    header.setAttribute('aria-controls',panelId);
    header.setAttribute('aria-expanded',String(expanded));
    header.replaceChildren(content, window.A0Icons.icon(expanded ? 'ChevronUp' : 'ChevronDown'));
  }
  function sequence(previous, next, navigate) {
    return (before, after) => {
      for (const [button, target] of [[previous, before], [next, after]]) {
        if (!button) continue;
        button.disabled = target == null;
        button.setAttribute('aria-disabled', String(button.disabled));
        button.onclick = button.disabled ? null : () => navigate(target);
      }
    };
  }
  (window.App.components ||= {}).controls={sequence,palette,superset,editKey,actionBadge,confirmBadge:actionBadge,metricControl,disclosure};
  document.querySelectorAll('button.btn, button.modal-context-action.is-danger').forEach(actionBadge);
})();
