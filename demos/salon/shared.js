(function(){
  var btn=document.querySelector('.menu-toggle'), nav=document.querySelector('.site-nav');
  if(btn&&nav){btn.addEventListener('click',function(){var o=nav.classList.toggle('open');btn.setAttribute('aria-expanded',o);btn.textContent=o?'Close':'Menu';});
    nav.querySelectorAll('a').forEach(function(a){a.addEventListener('click',function(){nav.classList.remove('open');btn.setAttribute('aria-expanded','false');btn.textContent='Menu';});});}
  document.querySelectorAll('form.demo-form').forEach(function(f){f.addEventListener('submit',function(e){e.preventDefault();var m=f.querySelector('.form-note');if(m){m.textContent='This is a demo site, so the form doesn’t send. On a real site, this request would go straight to the owner’s phone and email.';m.hidden=false;}});});
  var y=document.querySelector('[data-year]'); if(y) y.textContent=new Date().getFullYear();
  var hdr=document.querySelector('.site-header'); if(hdr){var s=function(){hdr.classList.toggle('scrolled',window.scrollY>40)};s();window.addEventListener('scroll',s,{passive:true});}
})();
