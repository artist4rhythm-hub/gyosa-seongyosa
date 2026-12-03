/* 📦 xlsx-lazy.js — 엑셀 도구(SheetJS · 약 880KB)를 «엑셀» 단추를 누를 때만 받음 (v241)
   예전: 출석부 · 반편성 · 학생관리 · 시간표 · 근무시간이 화면을 열 때마다 맨 먼저 받아 풀었음(화면이 그만큼 늦게 뜸).
   이제: needXLSX() 를 부르면 그때 받음 — 이미 받았으면 바로 true · 못 받으면 알리고 false */
(function(){
  'use strict';
  var URL_ = 'https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js', P = null;
  window.needXLSX = function(opt){
    var quiet = !!(opt && opt.quiet);      // quiet: 못 받아도 알리지 않음 (부르는 쪽에 다른 길이 있을 때 — 시간표의 CSV)
    if(window.XLSX && window.XLSX.utils) return Promise.resolve(true);
    if(P) return P;
    var shown = false;
    try{ if(window.showLoading){ window.showLoading('엑셀 도구를 준비하는 중…'); shown = true; } }catch(e){}
    var done = function(ok){ try{ if(shown && window.hideLoading) window.hideLoading(); }catch(e){} if(!ok){ P = null; if(quiet) return ok; var m = '엑셀 도구를 불러오지 못했어요 — 인터넷 연결을 확인하고 다시 눌러 주세요.'; try{ if(typeof window.toast === 'function') window.toast(m, 'err'); else window.alert(m); }catch(e){ try{ window.alert(m); }catch(e2){} } } return ok; };
    P = new Promise(function(res){
      var s = document.createElement('script'); s.src = URL_; s.async = true;
      var t = setTimeout(function(){ try{ s.remove(); }catch(e){} res(false); }, 30000);
      s.onload = function(){ clearTimeout(t); res(!!(window.XLSX && window.XLSX.utils)); };
      s.onerror = function(){ clearTimeout(t); try{ s.remove(); }catch(e){} res(false); };
      document.head.appendChild(s);
    }).then(done);
    return P;
  };
})();
