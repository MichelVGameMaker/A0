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
    if (key==='trash') button.classList.add('inline-keyboard-key--danger');
    else button.dataset.wide='true';
  }
  function confirmBadge(button) {
    if (button.textContent.trim() !== 'Confirmer' || button.querySelector('.confirm-disc')) return;
    const disc=document.createElement('span');
    disc.className='confirm-disc';
    disc.append(window.A0Icons.icon('Check',16));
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
  (window.App.components ||= {}).controls={palette,superset,editKey,confirmBadge,metric};
  document.querySelectorAll('button.btn').forEach(confirmBadge);
})();
