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
  // Share the timing of the release and the anchored selector reveal.
  const reboundDuration = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--release-duration')) || 220;
  function rebound(start, peak, lift, settle, echo, end) {
    return [
      {...start, easing:'ease-in'},
      {...peak, offset:.30, easing:'ease-out'},
      {...lift, offset:.55, easing:'ease-in'},
      {...settle, offset:.75, easing:'ease-out'},
      {...echo, offset:.90, easing:'ease-in'},
      end
    ];
  }
  // Shared impact timing for selector, dialog and set feedback.
  function playRebound(element, frames, duration = reboundDuration) {
    if (motion.matches || !element?.animate) return;
    return element.animate(rebound(...frames), {duration});
  }

  function canVibrate() {
    return typeof window.navigator?.vibrate === 'function';
  }

  function vibrate(ms) {
    if (!canVibrate()) return;
    try { window.navigator.vibrate(ms); }
    catch { /* A device policy must never interrupt the timer or the set. */ }
  }

  const interactive = 'button,a[href],input:not([type=hidden]),textarea,summary,label,[role=button],[role=tab],[role=switch],[role=menuitem],' +
    '.clickable,.stats-timeline-item,.stats-chart-point,[data-stats-summary-link],.analysis-link,.set-edit-input,.exercise-card-name,' +
    '.exec-meta-cell:not(:empty),.exercise-card--full-sets';
  const immediate = 'input,textarea,select,label,summary,a[href],.set-edit-input,.stats-chart-point,' +
    '.inline-keyboard-key,.inline-keyboard-action,.inline-keyboard-timer-unlink,.session-card-set-cell,#navTimer,#dlgExecTimer *,' +
    '[data-immediate],.exercise-card--full-sets';

  const impacts = new WeakMap();
  const cancelledReleases = new WeakSet();
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  let held = null;
  let cancelledClick = null;

  function impact(field, bounds) {
    if (motion.matches || !field.animate) return;
    const strength = field.matches('.major,.inline-keyboard-key,.inline-keyboard-action,[data-action=confirm]') ? 1 :
      field.matches('input,textarea,select,.metric-control-button,.metric-control-option,.tag,.day-cell,.stats-toggle-btn,[role=tab],[role=switch],.coach-tabs button,.dsGroup button') ? .5 : .75;
    const frame = (drop, compression, shade) => ({
      translate:'0 ' + drop * strength + 'px',
      scale:(1 - compression * strength * 3 / 14) + ' ' + (1 - compression * strength),
      filter:'brightness(' + (1 - shade * strength) + ')'
    });
    // Hold steady until release, even on a long press.
    const animation = field.animate([frame(0,0,0), frame(0,.09,.06)],
      {duration:75, easing:'ease-out', fill:'forwards'});
    impacts.set(field, {animation, bounds, frame});
  }

  // Move only the decorative background. TagGroup still owns selection.
  function slideTag(from, to) {
    const group = to.parentElement;
    group.querySelector('.tag-slider')?.remove();
    const slider = document.createElement('span');
    slider.className = 'tag-slider';
    slider.setAttribute('aria-hidden','true');
    const dx = to.offsetLeft - from.offsetLeft;
    const dy = to.offsetTop - from.offsetTop;
    const distance = Math.hypot(dx,dy);
    if (!distance) return;
    const frame = (offset, start = false) => ({
      transform:'translate(' + (start ? -dx : offset*dx/distance) + 'px,' +
        (start ? -dy : offset*dy/distance) + 'px)',
      width:(start ? from : to).offsetWidth + 'px',
      height:(start ? from : to).offsetHeight + 'px'
    });
    slider.style.left = to.offsetLeft + 'px';
    slider.style.top = to.offsetTop + 'px';
    group.append(slider);
    const animation = playRebound(slider,
      [frame(0,true),frame(3),frame(-2),frame(1),frame(-.5),frame(0)]);
    const clear = () => slider.remove();
    if (animation) animation.finished.then(clear,clear);
    else clear();
  }

  // Preview only the paint. ARIA, selection and navigation belong to the real action.
  function previewSelection(field) {
    if (!field.matches('.tag,.day-cell,.stats-toggle-btn,.tab,.coach-tabs button,.dsGroup button,.superset-item,' +
        '.metric-control-button,.metric-control-option,.analysis-choice,.list-card,.exercise-card-name,' +
        '.app-check,.stats-chart-point')) return;
    let target = field;
    if (field.matches('.analysis-choice')) target = field.closest('.analysis-session');
    if (field.matches('.list-card,.exercise-card-name,.exercise-card-check')) {
      target = field.closest('.list-card');
      if (!target?.querySelector('.exercise-card-check')) return;
    }
    if (!target) return;
    const live = field.matches('input,[data-immediate],.stats-chart-point');
    const toggle = target.matches('.superset-item,.analysis-session,.list-card,#navMenu,[data-tag-mode=multi] .tag');
    const selected = toggle && target.matches('.selected,.is-selected,[aria-pressed=true],[aria-expanded=true]');
    target.dataset.release = live ? 'live' : selected ? 'off' : 'on';
    // Fade the previous choice in the same group, without changing its logical state.
    const single = !live && !toggle && field.matches('.stats-toggle-btn,.tag,.day-cell,.coach-tabs button,.dsGroup button,.metric-control-option');
    const previous = single && target.parentElement?.querySelector(
      ':scope > :is(.selected,.is-active,[aria-pressed=true]):not([data-release])');
    if (previous) {
      previous.dataset.release = 'off';
      if (target.parentElement?.dataset?.tagMode === 'mono') slideTag(previous, target);
    }
    return () => {
      delete target.dataset.release;
      if (previous && previous.dataset.release === 'off') delete previous.dataset.release;
    };
  }

  function release(complete = false) {
    if (!held) return;
    const {field} = held;
    held = null;
    const effect = impacts.get(field);
    if (!effect) return;
    const css = getComputedStyle(field);
    const from = {translate:css.translate, scale:css.scale, filter:css.filter};
    effect.animation.cancel();
    impacts.delete(field);
    if (motion.matches || !field.isConnected || !field.getClientRects().length) return;
    const {frame} = effect;
    // Accelerate into the impact, then shorten each successive rebound.
    const frames = complete ? rebound(from, frame(5,.14,.12), frame(-2,-.025,0),
      frame(1,.035,.04), frame(-.5,-.008,0), frame(0,0,0)) :
      [{...from, easing:'ease-out'}, frame(0,0,0)];
    const clearPreview = complete ? previewSelection(field) : undefined;
    const animation = field.animate(frames, {duration:complete ? reboundDuration : 110});
    const result = {animation, bounds:effect.bounds, complete, clearPreview, action:complete && effect.action};
    impacts.set(field, result);
    animation.oncancel = () => {
      if (impacts.get(field) === result) {
        impacts.delete(field);
        clearPreview?.();
      }
    };
    animation.onfinish = () => {
      if (impacts.get(field) !== result) return;
      impacts.delete(field);
      try {
        if (result.action && field.isConnected && field.getClientRects().length &&
            !field.closest(':disabled,[aria-disabled=true],[inert],[hidden]') &&
            (!document.querySelector('dialog[open]:not(#dlgExecTimer)') || field.closest('dialog[open]'))) result.action();
      } finally {
        clearPreview?.();
      }
    };
  }

  // Commit a single day before the first await, while the release preview still covers both cells.
  function selectDay(button) {
    const group = button.closest('.week-strip,.month-grid');
    for (const day of group.querySelectorAll('.day-cell.selected')) {
      if (day === button) continue;
      day.classList.remove('selected');
      day.setAttribute('aria-pressed','false');
    }
    button.classList.add('selected');
    button.setAttribute('aria-pressed','true');
  }

  function afterImpact(field, action) {
    const effect = impacts.get(field);
    if (!effect) return action();
    if (effect.complete === false) return;
    effect.action ||= action;
  }

  function press(event) {
    const keyboard = event.type === 'keydown';
    if (keyboard && (event.repeat || !['Enter',' '].includes(event.key))) return;
    if (!keyboard && (!event.isPrimary || event.button !== 0)) return;
    cancelledClick = null;
    release();
    const target = event.target.closest(interactive);
    if (target?.matches('.exercise-card--full-sets') && event.target.closest('.session-card-sets')) return;
    const field = target?.matches('label') ? target.control : target;
    if (!field || impacts.get(field)?.action || field.closest(':disabled,[aria-disabled=true],[inert],.select-source,.list-card__handle')) return;
    if (keyboard && field.matches('textarea,input:not([type=checkbox],[type=radio],[type=button],[type=submit])')) return;
    const previous = impacts.get(field);
    previous?.clearPreview?.();
    previous?.animation.cancel();
    impacts.delete(field);
    const bounds = field.getBoundingClientRect();
    if (!bounds.width || !bounds.height) return;
    const hit = field === target ? field.closest('label') || field : target;
    held = {field, hit, bounds:hit === field ? bounds : hit.getBoundingClientRect(), key:event.key, id:event.pointerId};
    if (!keyboard && field.matches('button') && field.isConnected && event.isTrusted) {
      try { field.setPointerCapture?.(event.pointerId); }
      catch (error) { if (error.name !== 'NotFoundError') throw error; }
    }
    impact(field, bounds);
  }

  function track(event) {
    if (!held || event.pointerId !== held.id) return;
    const {left,right,top,bottom} = held.bounds;
    const outside = event.clientX < left || event.clientX > right || event.clientY < top || event.clientY > bottom;
    if (outside || event.type === 'pointercancel') {
      cancelledClick = held.hit;
      release();
    } else if (event.type === 'pointerup') release(true);
  }
  document.addEventListener('pointerdown', press, {capture:true, passive:true});
  for (const type of ['pointermove','pointercancel','pointerup']) {
    document.addEventListener(type, event => {
      track(event);
      if (type === 'pointerup' && cancelledClick?.contains(event.target)) cancelledReleases.add(event);
    }, {capture:true, passive:true});
  }
  document.addEventListener('click', event => {
    if (!event.isTrusted) return; // Includes our single replay and existing programmatic shortcuts.
    if (cancelledClick && event.detail) {
      const hit = cancelledClick;
      cancelledClick = null;
      if (hit.contains(event.target)) {
        event.preventDefault();
        event.stopImmediatePropagation();
        return;
      }
    }
    const field = event.target.closest(interactive);
    if (!field || field.matches(immediate) || !field.click) return;
    const effect = impacts.get(field);
    // Enter may activate on keydown. Space and pointer clicks arrive after release.
    if (!effect || (!effect.complete && !(held?.field === field && held.key))) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    afterImpact(field, () => field.click());
  }, true);
  document.addEventListener('keydown', press, true);
  document.addEventListener('keyup', event => { if (held?.key === event.key) release(true); }, true);
  document.addEventListener('focusout', event => { if (held?.key && held.field === event.target) release(); });
  window.addEventListener('blur', () => release());
  document.addEventListener('visibilitychange', () => release());

  let nextMenuId = 0;

  function metricControl({label, value, options, format, optionIcon, onSelect, normalize = n => n, simple = false, filter = false, disabled, display = format}) {
    const wrapper = document.createElement('div');
    wrapper.className = 'metric-control';
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'metric-control-button';
    const menu = document.createElement('dialog');
    menu.className = 'metric-control-menu';
    menu.id = 'metric-options-' + (++nextMenuId);
    button.setAttribute('aria-haspopup','dialog');
    menu.setAttribute('aria-label',label);
    button.setAttribute('aria-controls',menu.id);
    button.setAttribute('aria-expanded','false');
    wrapper.append(button,menu);

    let listeners;
    function place() {
      const rect = impacts.get(button)?.bounds || button.getBoundingClientRect();
      const viewport = window.visualViewport;
      const left = (viewport?.offsetLeft || 0) + 8;
      const top = (viewport?.offsetTop || 0) + 8;
      const right = left + (viewport?.width || innerWidth) - 16;
      const bottom = top + (viewport?.height || innerHeight) - 16;
      const width = (viewport?.width || innerWidth) * 0.6;
      const x = Math.max(left, Math.min(right - width, rect.left + (rect.width - width) / 2));
      menu.style.width = width + 'px';
      const below = bottom - rect.top;
      const above = rect.bottom - top;
      // Let flex layout measure wrapped labels at the final width.
      const limit = Math.min((viewport?.height || innerHeight) * .9, bottom - top);
      menu.style.maxHeight = limit + 'px';
      const height = Math.min(menu.offsetHeight, limit);
      const alignBottom = below < height && above > below;
      const y = alignBottom ? rect.bottom - height : rect.top;
      menu.style.left = x + 'px';
      const menuTop = Math.max(top, Math.min(bottom - height, y));
      menu.style.top = menuTop + 'px';
      // Anchor to the field even when the viewport shifts a tall menu.
      const originY = Math.max(0, Math.min(height, (alignBottom ? rect.bottom : rect.top) - menuTop));
      menu.style.transformOrigin = (rect.left + rect.width / 2 - x) + 'px ' + originY + 'px';
    }
    function close() {
      listeners?.abort();
      if (menu.open) menu.close();
      button.setAttribute('aria-expanded','false');
    }
    // Keep the backdrop in place through pointerup. Only the completed click dismisses it.
    menu.addEventListener('click', event => {
      event.stopPropagation();
      if (event.target !== menu) return;
      event.preventDefault();
      const rect = menu.getBoundingClientRect();
      if (event.clientX < rect.left || event.clientX >= rect.right ||
          event.clientY < rect.top || event.clientY >= rect.bottom) close();
    });
    menu.addEventListener('cancel', event => {
      event.preventDefault();
      close();
    });
    function render() {
      if (simple || filter) {
        const text = document.createElement('span');
        text.className = 'metric-control-value';
        text.textContent = display(value);
        const icon = optionIcon?.(value);
        button.replaceChildren(...(icon ? [A0Icons.icon(icon,18)] : []), text, A0Icons.icon('ChevronDown',16));
        button.setAttribute('aria-label', text.textContent && text.textContent !== label ? label + ' · ' + text.textContent : label);
        button.classList.toggle('is-filtered', filter && value > 0);
      } else {
        metric(button,label,format(value),value);
      }
      for (const option of menu.children) {
        option.setAttribute('aria-pressed',String(option.value === String(value)));
      }
    }
    function populate() {
      const items = typeof options === 'function' ? options() : options;
      menu.replaceChildren();
      for (const n of items) {
        const option = document.createElement('button');
        option.type = 'button';
        option.className = 'metric-control-option';
        option.value = String(n);
        option.disabled = Boolean(disabled?.(n));
        const icon = optionIcon?.(n);
        if (icon) option.append(A0Icons.icon(icon));
        option.append(document.createTextNode(format(n)));
        option.onclick = () => {
          value = normalize(n);
          render();
          close();
          button.focus({preventScroll:true});
          onSelect?.(value);
        };
        menu.append(option);
      }
      render();
    }
    button.onclick = event => {
      event.stopPropagation();
      if (menu.open) return close();
      populate();
      if (!menu.childElementCount) return;
      button.focus({preventScroll:true});
      window.App.components.modalDialog.show(menu);
      button.setAttribute('aria-expanded','true');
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
      if (!motion.matches) {
        // Keep the edge at the trigger fixed. Limit overshoot even for a tall menu.
        const height = Math.max(1,menu.offsetHeight);
        const reveal = delta => ({opacity:1, transform:'scaleY(' + (1 + delta / height) + ')'});
        playRebound(menu, [{opacity:0,transform:'scaleY(.65)'}, reveal(4), reveal(-2),
          reveal(1), reveal(-.5), reveal(0)]);
      }
      const current = menu.querySelector('[aria-pressed=true]');
      current?.focus({preventScroll:true});
      menu.scrollTop = current ? Math.max(0, current.offsetTop + (current.offsetHeight - menu.clientHeight) / 2) : 0;
    };
    wrapper.onkeydown = event => {
      if (!menu.open) return;
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        event.preventDefault();
        const focused = menu.querySelector(':focus');
        const direction = event.key === 'ArrowDown' ? 'nextElementSibling' : 'previousElementSibling';
        let next = focused?.[direction];
        while (next?.disabled) next = next[direction];
        (next || focused || menu.querySelector('[aria-pressed=true]') || menu.firstElementChild)?.focus();
      }
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        close();
        button.focus({preventScroll:true});
      }
    };
    wrapper.close = close;
    wrapper.setValue = next => {
      value = next;
      render();
    };
    render();
    return wrapper;
  }

  // Keep the original field as the single source of option labels, values and change events.
  const bindings = new WeakMap();
  function fillSelect(select, items, placeholder) {
    select.replaceChildren(new Option(placeholder, ''), ...items.map(item =>
      typeof item === 'string' ? new Option(item,item) : new Option(item.label,item.value)));
  }

  function bindSelect(select) {
    if (bindings.has(select)) return bindings.get(select)();
    const caption = select.labels?.[0];
    const label = select.getAttribute('aria-label') || caption?.textContent.trim() || select.options[0]?.text || 'Choisir';
    const control = metricControl({
      label, simple:true, filter:select.classList.contains('library-filter'),
      value:select.selectedIndex,
      options:() => Array.from(select.options, (_, i) => i).filter(i => !select.options[i].hidden),
      format:i => select.options[i]?.label || label,
      optionIcon:i => select.options[i]?.dataset.icon,
      disabled:i => select.options[i].disabled,
      onSelect(index) {
        if (select.selectedIndex === index) return;
        select.selectedIndex = index;
        select.dispatchEvent(new Event('input',{bubbles:true}));
        select.dispatchEvent(new Event('change',{bubbles:true}));
      }
    });
    const trigger = control.firstElementChild;
    trigger.id = select.id ? select.id + 'Button' : 'choice-' + nextMenuId;
    if (caption) caption.htmlFor = trigger.id;
    if (select.classList.contains('flex-1')) control.classList.add('flex-1');
    select.classList.add('select-source');
    select.after(control);
    function sync() {
      control.hidden = select.hidden;
      trigger.disabled = select.disabled || !select.options.length;
      if (control.hidden || trigger.disabled) control.close();
      control.setValue(select.selectedIndex);
      return control;
    }
    bindings.set(select, sync);
    select.addEventListener('change', sync);
    new MutationObserver(() => {
      // A replacement option list invalidates the indices of an open menu.
      control.close();
      sync();
    }).observe(select, {childList:true, subtree:true, attributes:true,
      attributeFilter:['disabled','hidden','selected','label','data-icon']});
    return sync();
  }
  document.addEventListener('DOMContentLoaded', () => document.querySelectorAll('select').forEach(bindSelect));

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
  (window.App.components ||= {}).controls={canVibrate,vibrate,playRebound,selectDay,afterImpact,cancelledRelease:event => cancelledReleases.has(event),sequence,palette,superset,editKey,actionBadge,confirmBadge:actionBadge,metricControl,fillSelect,bindSelect,disclosure};
  document.querySelectorAll('button.btn, button.modal-context-action.is-danger').forEach(actionBadge);
})();
