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

  function metricControl({label, value, options, format, optionIcon, onSelect, normalize = n => n}) {
    const wrapper = document.createElement('div');
    wrapper.className = 'metric-control';
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'metric-control-button';
    const menu = document.createElement('div');
    menu.className = 'metric-control-menu';
    if (menu.showPopover) menu.popover = 'manual';
    menu.id = 'metric-options-' + (++nextMenuId);
    menu.setAttribute('role','group');
    menu.setAttribute('aria-label',label);
    button.setAttribute('aria-controls',menu.id);
    button.setAttribute('aria-expanded','false');
    wrapper.append(button,menu);

    let listeners;
    function place() {
      const rect = button.getBoundingClientRect();
      const viewport = window.visualViewport;
      const left = (viewport?.offsetLeft || 0) + 8;
      const top = (viewport?.offsetTop || 0) + 8;
      const right = left + (viewport?.width || innerWidth) - 16;
      const bottom = top + (viewport?.height || innerHeight) - 16;
      const width = Math.min(right - left, Math.max(rect.width, 176));
      const x = Math.max(left, Math.min(right - width, rect.left + (rect.width - width) / 2));
      menu.style.width = width + 'px';
      const below = bottom - rect.bottom - 4;
      const above = rect.top - top - 4;
      const desired = Math.min(280, menu.scrollHeight + 2);
      const up = below < desired && above > below;
      const height = Math.min(desired, Math.max(48, up ? above : below));
      const y = up ? rect.top - height - 4 : rect.bottom + 4;
      menu.style.maxHeight = height + 'px';
      menu.style.left = x + 'px';
      menu.style.top = Math.max(top, Math.min(bottom - height, y)) + 'px';
      menu.style.transformOrigin = (rect.left + rect.width / 2 - x) + 'px ' + (up ? 'bottom' : 'top');
    }
    function close(target) {
      if (target && wrapper.contains(target)) return;
      listeners?.abort();
      if (menu.hidePopover && menu.matches(':popover-open')) menu.hidePopover();
      menu.classList.remove('is-open');
      button.setAttribute('aria-expanded','false');
      if (closeOpenMenu === close) closeOpenMenu = null;
    }
    function render() {
      metric(button,label,format(value),value);
      options.forEach((n,i) => menu.children[i].setAttribute('aria-pressed',String(n === value || (typeof n === 'number' && n === Number(value)))));
    }
    for (const n of options) {
      const option = document.createElement('button');
      option.type = 'button';
      option.className = 'metric-control-option';
      const icon = optionIcon?.(n);
      if (icon) option.append(A0Icons.icon(icon));
      option.append(document.createTextNode(format(n)), A0Icons.icon('Check'));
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
      button.focus({preventScroll:true});
      menu.showPopover?.();
      place();
      listeners = new AbortController();
      const {signal} = listeners;
      window.addEventListener('resize', place, {signal});
      window.visualViewport?.addEventListener('resize', place, {signal});
      window.visualViewport?.addEventListener('scroll', place, {signal});
      document.addEventListener('scroll', e => {
        if (e.target !== menu) close();
      }, {capture:true, signal});
      wrapper.closest('dialog')?.addEventListener('close', () => close(), {signal});
      if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
        menu.animate([{opacity:0,transform:'scale(.94,.8)'},{opacity:1,transform:'scale(1)'}],
          {duration:160, easing:'ease-out'});
      }
      const current = menu.querySelector('[aria-pressed=true]');
      menu.scrollTop = current ? current.offsetTop - menu.clientHeight / 2 + current.offsetHeight / 2 : 0;
    };
    wrapper.onkeydown = event => {
      if (!menu.classList.contains('is-open')) return;
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        event.preventDefault();
        const focused = menu.querySelector(':focus');
        const next = event.key === 'ArrowDown' ? focused?.nextElementSibling : focused?.previousElementSibling;
        (next || focused || menu.querySelector('[aria-pressed=true]') || menu.firstElementChild)?.focus();
      }
      if (event.key === 'Escape') {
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
