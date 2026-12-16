/* Noor Online · 정책 페이지 공통: 머리글·바닥글, 언어 전환(English / 한국어), 운영자 정보 채우기 */
(function(){
  var S=window.SITE||{},q=new URLSearchParams(location.search);
  var lang=q.get('lang')||(function(){try{return localStorage.getItem('noor_legal_lang')}catch(e){}})()||((navigator.language||'').slice(0,2)==='ko'?'ko':'en');
  if(lang!=='ko')lang='en';
  var page=document.body.dataset.page,N={
    en:{pricing:'Pricing',terms:'Terms',privacy:'Privacy',refund:'Refunds',game:'Play',mor:'Our order process is conducted by our online reseller Paddle.com. Paddle.com is the Merchant of Record for all our orders.',op:'Operated by'},
    ko:{pricing:'가격',terms:'이용약관',privacy:'개인정보처리방침',refund:'환불정책',game:'게임하기',mor:'주문 처리는 온라인 리셀러 Paddle.com이 대행합니다. 모든 주문의 판매 기록 주체(Merchant of Record)는 Paddle.com입니다.',op:'운영'}};
  var star='<svg viewBox="0 0 24 24"><path d="M12 1.5l2.6 4.2 4.8-1.2-1.2 4.8 4.3 2.7-4.3 2.7 1.2 4.8-4.8-1.2L12 22.5l-2.6-4.2-4.8 1.2 1.2-4.8L1.5 12l4.3-2.7-1.2-4.8 4.8 1.2z"/></svg>';
  function link(p){return p+'.html'+(lang==='ko'?'?lang=ko':'')}
  function render(){
    var t=N[lang];document.documentElement.lang=lang;try{localStorage.setItem('noor_legal_lang',lang)}catch(e){}
    var nav=['pricing','terms','privacy','refund'].map(function(p){return '<a href="'+link(p)+'"'+(p===page?' aria-current="page"':'')+'>'+t[p]+'</a>'}).join('');
    document.getElementById('top').innerHTML='<div class="in"><a class="brand" href="./">'+star+'Noor Online</a><nav>'+nav+'<a href="./">'+t.game+' →</a></nav><div class="lang"><button data-x="en">English</button><button data-x="ko">한국어</button></div></div>';
    document.querySelectorAll('.lang button').forEach(function(b){b.classList.toggle('on',b.dataset.x===lang);b.onclick=function(){lang=b.dataset.x;history.replaceState(null,'',location.pathname+(lang==='ko'?'?lang=ko':''));render()}});
    var who=lang==='ko'?(S.sellerKo+' ('+S.sellerEn+')'):S.sellerEn;
    document.getElementById('foot').innerHTML='<div class="links">'+nav+'<a href="mailto:'+S.email+'">'+S.email+'</a></div><div>'+t.mor+'</div><div>© 2026 Noor Online · '+t.op+' '+who+(S.regNo?' · '+S.regNo:'')+' · '+S.address+'</div>';
    document.querySelectorAll('[data-s]').forEach(function(e){var k=e.dataset.s;e.textContent=k==='seller'?who:(k==='mailto'?S.email:S[k]);if(k==='mailto'||k==='email'){e.href='mailto:'+S.email}});
    document.querySelectorAll('a[data-p]').forEach(function(a){a.href=link(a.dataset.p)});
  }
  render();
})();
