(() => {
  'use strict';
  const toggle=document.querySelector('.migration-menu');
  const nav=document.querySelector('#migration-nav');
  const closeNav=()=>{toggle?.setAttribute('aria-expanded','false');nav?.classList.remove('is-open');};
  toggle?.addEventListener('click',()=>{const open=toggle.getAttribute('aria-expanded')!=='true';toggle.setAttribute('aria-expanded',String(open));nav.classList.toggle('is-open',open);});
  nav?.querySelectorAll('a').forEach(a=>a.addEventListener('click',closeNav));
  document.querySelectorAll('.ewp-faq-question').forEach(button=>{
    const item=button.closest('.ewp-faq-item');
    const answer=item?.querySelector('.ewp-faq-answer');
    if(!item||!answer)return;
    const expanded=open=>{item.classList.toggle('active',open);button.setAttribute('aria-expanded',String(open));answer.hidden=!open;};
    expanded(item.classList.contains('active'));
    button.addEventListener('click',()=>{
      const open=button.getAttribute('aria-expanded')!=='true';
      const group=item.closest('.ewp-faq-wrap')||item.parentElement;
      group.querySelectorAll('.ewp-faq-item').forEach(other=>{
        const question=other.querySelector('.ewp-faq-question');const panel=other.querySelector('.ewp-faq-answer');
        other.classList.remove('active');question?.setAttribute('aria-expanded','false');if(panel)panel.hidden=true;
      });
      expanded(open);
    });
  });
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&toggle?.getAttribute('aria-expanded')==='true'){closeNav();toggle.focus();}});
  const dialog=document.querySelector('#migration-photo-dialog');
  document.querySelectorAll('[data-lightbox-src]').forEach(button=>button.addEventListener('click',()=>{
    if(!dialog)return;
    const image=dialog.querySelector('img');image.src=button.dataset.lightboxSrc;image.alt=button.dataset.lightboxCaption||'Window treatment project';
    dialog.querySelector('p').textContent=button.dataset.lightboxCaption||'';
    dialog.showModal();
  }));
  document.querySelector('.migration-dialog-close')?.addEventListener('click',()=>dialog.close());
  dialog?.addEventListener('click',event=>{if(event.target===dialog)dialog.close();});
  document.querySelectorAll('img').forEach(image=>{const show=()=>image.classList.add('loaded','sqs-image-content-loaded');if(image.complete)show();else image.addEventListener('load',show,{once:true});});
})();
