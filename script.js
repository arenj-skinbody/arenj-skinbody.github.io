(function () {
  // ---------- 유입 경로별 문자 예약 문구 자동 설정 (?src=ig|th|np|kk|gg) ----------
  // 예: ?src=ig → "[인] 안녕하세요, 예약 문의드려요"
  // ?src=가 없어도 Instagram이 붙이는 ?utm_source=ig(instagram, ig_web_link_in_bio 등)는 ig로 인식한다.
  // 파라미터가 없으면 같은 탭(sessionStorage)에 저장된 유입 경로를 쓰고, 그것도 없으면 [홈].
  var SMS_NUMBER = '01022247587';
  var SRC_KEY = 'arenj_src';
  var SRC_LABEL = { ig: '인', th: '스', np: '네', kk: '카', gg: '구' };
  var DEFAULT_LABEL = '홈';

  function hasSrcCode(code) {
    return Object.prototype.hasOwnProperty.call(SRC_LABEL, code);
  }

  function readStoredSrc() {
    try { return window.sessionStorage.getItem(SRC_KEY); } catch (e) { return null; }
  }

  function storeSrc(code) {
    try { window.sessionStorage.setItem(SRC_KEY, code); } catch (e) { /* 저장 불가 환경 무시 */ }
  }

  function readQuerySrc() {
    var search = window.location.search || '';
    try {
      if (typeof URLSearchParams !== 'undefined') {
        var params = new URLSearchParams(search);
        if (!params.has('src')) return null;
        return params.get('src');
      }
    } catch (e) { /* fallback 사용 */ }
    var m = search.match(/[?&]src=([^&]*)/);
    if (!m) return null;
    try { return decodeURIComponent(m[1].replace(/\+/g, ' ')); } catch (e) { return m[1]; }
  }

  function readUtmSource() {
    var search = window.location.search || '';
    try {
      if (typeof URLSearchParams !== 'undefined') {
        return new URLSearchParams(search).get('utm_source');
      }
    } catch (e) { /* fallback 사용 */ }
    var m = search.match(/[?&]utm_source=([^&]*)/);
    if (!m) return null;
    try { return decodeURIComponent(m[1].replace(/\+/g, ' ')); } catch (e) { return m[1]; }
  }

  // Instagram이 링크에 자동으로 붙이는 utm_source만 'ig'로 매핑한다(대소문자 무관).
  function mapUtmSource(raw) {
    var v = String(raw).trim().toLowerCase();
    if (!v) return '';
    if (v === 'ig' || v === 'instagram') return 'ig';
    if (v.indexOf('instagram') === 0 || v.indexOf('ig_') === 0 || v.indexOf('ig-') === 0) return 'ig';
    return '';
  }

  function resolveSrcCode() {
    var raw = readQuerySrc();
    if (raw !== null) {
      // URL에 src가 있으면 그것이 우선. 인식하지 못한 값은 홈으로 처리한다.
      var key = String(raw).trim().toLowerCase();
      var code = hasSrcCode(key) ? key : '';
      storeSrc(code);
      return code;
    }
    var utm = readUtmSource();
    if (utm !== null) {
      var utmCode = mapUtmSource(utm);
      if (utmCode) {
        storeSrc(utmCode);
        return utmCode;
      }
    }
    var saved = readStoredSrc();
    return (saved && hasSrcCode(saved)) ? saved : '';
  }

  function applySmsLinks() {
    var code = resolveSrcCode();
    var label = SRC_LABEL[code] || DEFAULT_LABEL;
    var href = 'sms:' + SMS_NUMBER + '?body=' + encodeURIComponent('[' + label + '] 안녕하세요, 예약 문의드려요');
    document.querySelectorAll('a[href^="sms:"]').forEach(function (a) {
      a.setAttribute('href', href);
    });
  }

  applySmsLinks();

  var toast = document.getElementById('toast');
  var toastTimer = null;
  var allowCopy = false;

  function showToast(message) {
    if (!toast) return;
    toast.textContent = message;
    toast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toast.classList.remove('show'); }, 2400);
  }

  function copyText(text, okMessage, failMessage) {
    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(text).then(function () {
        showToast(okMessage);
      }).catch(function () { fallbackCopy(text, okMessage, failMessage); });
      return;
    }
    fallbackCopy(text, okMessage, failMessage);
  }

  function fallbackCopy(text, okMessage, failMessage) {
    var ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.top = '-1000px';
    document.body.appendChild(ta);
    ta.select();
    var ok = false;
    allowCopy = true;
    try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
    allowCopy = false;
    document.body.removeChild(ta);
    showToast(ok ? okMessage : failMessage);
  }

  document.querySelectorAll('[data-copy]').forEach(function (el) {
    el.addEventListener('click', function () {
      var text = el.getAttribute('data-copy');
      copyText(text,
        '카카오톡 아이디 ' + text + ' 를 복사했습니다',
        '카카오톡에서 ' + text + ' 를 검색해 주세요');
    });
  });

  // ---------- 예약 양식 복사 버튼 ----------
  // 문자(sms:) 링크와 같은 유입 경로 라벨([인]·[스]·[네]·[카]·[구]·[홈])을 붙여 3항목 양식을 만든다.
  function buildBookingForm() {
    var code = resolveSrcCode();
    var label = SRC_LABEL[code] || DEFAULT_LABEL;
    return [
      '[' + label + '] 안녕하세요, 예약 문의드려요',
      '• 희망 날짜/시간:',
      '• 원하시는 코스/시간:',
      '• 처음 방문 여부:'
    ].join('\n');
  }

  document.querySelectorAll('[data-copy-form]').forEach(function (el) {
    el.addEventListener('click', function () {
      copyText(buildBookingForm(),
        '예약 양식을 복사했습니다. 문자나 카톡에 붙여넣어 보내주세요',
        '예약 양식을 복사하지 못했습니다. 직접 적어 보내주세요');
    });
  });

  // ---------- 복사·우클릭·드래그·이미지 저장 방지 ----------
  // 클릭(문자·전화 링크, 카톡 복사 버튼, 네비게이션, 모든 버튼)은 건드리지 않는다.
  function isTypingField(target) {
    return !!(target && (target.tagName === 'TEXTAREA' || target.tagName === 'INPUT'));
  }

  document.addEventListener('contextmenu', function (e) {
    e.preventDefault();
  });

  document.addEventListener('dragstart', function (e) {
    e.preventDefault();
  });

  document.addEventListener('selectstart', function (e) {
    if (isTypingField(e.target)) return;
    e.preventDefault();
  });

  ['copy', 'cut'].forEach(function (type) {
    document.addEventListener(type, function (e) {
      // momo_JJ 복사 버튼의 fallback(execCommand)만 통과시킨다.
      if (allowCopy && isTypingField(e.target)) return;
      e.preventDefault();
    });
  });

  document.addEventListener('keydown', function (e) {
    if (!(e.ctrlKey || e.metaKey) || e.altKey) return;
    if (isTypingField(e.target)) return;
    var code = e.code || '';
    var key = (e.key || '').toLowerCase();
    var blockedCodes = ['KeyC', 'KeyA', 'KeyU', 'KeyS', 'KeyP'];
    var blockedKeys = ['c', 'a', 'u', 's', 'p'];
    if (blockedCodes.indexOf(code) !== -1 || blockedKeys.indexOf(key) !== -1) {
      e.preventDefault();
      e.stopPropagation();
    }
  }, true);

  // 스크롤하면 히어로 위의 투명 헤더가 아이보리 배경으로 바뀐다.
  var header = document.querySelector('.site-header');
  if (header) {
    var onScroll = function () {
      header.classList.toggle('is-scrolled', window.scrollY > 32);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
  }
})();
