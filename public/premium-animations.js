/* Premium animations: page entrance, staggered scroll reveals, hover lift,
   gentle image zoom. Respects prefers-reduced-motion. */
(() => {
  if (window.__premiumAnimations) return;
  window.__premiumAnimations = true;
  const style = document.createElement('style');
  style.id = 'premium-animations';
  style.textContent = `
    html{scroll-behavior:smooth}
    @media (prefers-reduced-motion:no-preference){
      body{animation:paPageIn .8s cubic-bezier(.22,1,.36,1) both}
      h1{animation:paRise 1s cubic-bezier(.22,1,.36,1) both}
      h2{animation:paRise .9s cubic-bezier(.22,1,.36,1) both}
      a,button,[role="button"]{transition:transform .35s cubic-bezier(.22,1,.36,1),box-shadow .35s ease,opacity .35s ease,background-color .35s ease,color .35s ease}
      a:hover,button:hover,[role="button"]:hover{transform:translateY(-2px)}
      a:active,button:active{transform:translateY(0) scale(.98)}
      img{transition:transform .8s cubic-bezier(.22,1,.36,1),filter .8s ease}
      img:hover{transform:scale(1.03)}
      .pa-reveal{opacity:0;transform:translateY(30px);transition:opacity .9s cubic-bezier(.22,1,.36,1),transform .9s cubic-bezier(.22,1,.36,1);transition-delay:var(--pa-delay,0ms);will-change:opacity,transform}
      .pa-reveal.pa-in{opacity:1;transform:none}
    }
    @keyframes paPageIn{from{opacity:0}to{opacity:1}}
    @keyframes paRise{from{opacity:0;transform:translateY(24px)}to{opacity:1;transform:none}}
    ::selection{background:rgba(212,175,55,.35)}`;
  document.head.appendChild(style);
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  if (!('IntersectionObserver' in window)) return;
  const io = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      if (e.isIntersecting) { e.target.classList.add('pa-in'); io.unobserve(e.target); }
    });
  }, { threshold: 0.12, rootMargin: '0px 0px -6% 0px' });
  const tag = (root) => {
    if (!root || root.nodeType !== 1) return;
    const els = [
      ...(root.matches && root.matches('section,article') ? [root] : []),
      ...(root.querySelectorAll ? root.querySelectorAll('section,article') : []),
    ];
    els.forEach((el, i) => {
      if (el.classList.contains('pa-reveal')) return;
      el.style.setProperty('--pa-delay', Math.min(i % 4, 3) * 90 + 'ms');
      el.classList.add('pa-reveal');
      io.observe(el);
    });
  };
  const start = () => {
    tag(document.body);
    new MutationObserver((ms) => ms.forEach((m) => m.addedNodes.forEach(tag)))
      .observe(document.body, { childList: true, subtree: true });
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
