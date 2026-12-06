window.cwFill=function(D){

const forms=[...document.querySelectorAll('form')].filter(f=>f.querySelector('textarea')&&f.offsetParent!==null);
if(!forms.length)return JSON.stringify({ok:false,why:'no visible form'});
const f=forms[0];
if(/recaptcha|hcaptcha|turnstile/i.test(document.documentElement.innerHTML))return JSON.stringify({ok:false,why:'captcha'});
const lab=el=>{let t=[el.name,el.id,el.placeholder,el.getAttribute('aria-label'),el.autocomplete].join(' ');if(el.id){const l=document.querySelector('label[for="'+CSS.escape(el.id)+'"]');if(l)t+=' '+l.innerText}const p=el.closest('label');if(p)t+=' '+(p.innerText||'').slice(0,60);else{const q=el.parentElement;const qt=q?(q.innerText||'').trim():'';if(qt.length<50)t+=' '+qt}return t.toLowerCase()};
const set=(el,v)=>{const proto=el.tagName==='TEXTAREA'?HTMLTextAreaElement.prototype:HTMLInputElement.prototype;Object.getOwnPropertyDescriptor(proto,'value').set.call(el,v);el.dispatchEvent(new Event('input',{bubbles:true}));el.dispatchEvent(new Event('change',{bubbles:true}))};
const filled=[],missing=[];
for(const el of f.querySelectorAll('input,textarea,select')){
 const ty=(el.type||'').toLowerCase();if(['hidden','submit','button','image','reset','file'].includes(ty))continue;if(el.offsetParent===null)continue;
 const t=lab(el);let v=null;
 if(el.tagName==='TEXTAREA')v=D.msg;
 else if(ty==='email'||/e-?mail/.test(t))v='tristan@causewaystudiofl.com';
 else if(ty==='tel'||/phone|tel\b|mobile|cell/.test(t))v='(727) 648-6904';
 else if(/first/.test(t))v='Tristan';
 else if(/last|surname/.test(t))v='Gresen';
 else if(/subject|regarding|topic/.test(t))v='Quick idea for your website';
 else if(/company|business|organi/.test(t))v='Causeway Studio';
 else if(/website|url|web site/.test(t))v='causewaystudiofl.com';
 else if(/zip|postal/.test(t))v='34698';
 else if(/city/.test(t))v='Dunedin';
 else if(/name/.test(t))v='Tristan Gresen';
 if(v!==null&&el.tagName!=='SELECT'&&ty!=='checkbox'&&ty!=='radio'){set(el,v);filled.push(t.slice(0,25)+'='+v.slice(0,12))}
 else if(el.required||el.getAttribute('aria-required')==='true'){missing.push((ty||el.tagName)+':'+t.slice(0,40))}
}
if(missing.length)return JSON.stringify({ok:false,why:'unhandled required',missing,filled});
window.__cwForm=f;f.scrollIntoView({block:'center'});return JSON.stringify({ok:true,filled})}
};window.cwSubmit=function(){const f=window.__cwForm;if(!f)return 'no form';const b=f.querySelector('button[type=submit],input[type=submit],button:not([type])');if(b){b.click();return 'clicked '+(b.innerText||b.value||'').trim()}if(f.requestSubmit){f.requestSubmit();return 'requestSubmit'}f.submit();return 'submit'};window.cwCheck=function(){return location.href+' | '+((document.body.innerText.match(/(thank|thanks|received|been sent|success|we will|we'll|get back|submitted)[^\n]{0,80}/i)||['NO CONFIRM'])[0])};window.cwGo=function(mid){return window.cwFill({msg:"Hi, I'm Tristan, a local web designer in Dunedin. I was looking at "+mid+" website and it could use a refresh, especially on phones, which is where most people look you up now. "+(arguments[1]?"You've got great Google reviews ("+arguments[1]+"), so the site should match. ":"")+"I'd be happy to make a free sample homepage so you can see what it could look like. No cost and nothing to sign. If you like it, a full site is $300 plus $40/month for hosting and updates. Want me to put one together? Reply here or text me at (727) 648-6904.\n\nTristan, Causeway Studio, causewaystudiofl.com"})};
