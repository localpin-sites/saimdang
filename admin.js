// 사임당 상담 신청 관리: 로그인·회원가입(가입 코드) → 신청 목록, 진행 상태·메모 저장, 거르기·찾기, CSV, 지우기
(function () {
  var C = window.SD_SB || {}, $ = function (id) { return document.getElementById(id); };
  var DEMO = /[?&]demo=1/.test(location.search), sb = null;
  var ST = ['신규', '연락함', '예약 확정', '보류', '취소'], ALL = [], fSt = '', started = false;
  var DOM = '@saimdang.local';   // 아이디를 Supabase 로그인용 주소로 바꿔 씀(메일은 보내지 않음)

  function view(v) { ['vOff', 'vAuth', 'vApp'].forEach(function (x) { $(x).hidden = x !== v; }); $('adTop').hidden = v !== 'vApp'; }
  function msg(id, t, ok) { var m = $(id); m.textContent = t || ''; m.className = 'ad-msg' + (ok ? ' ok' : ''); m.hidden = !t; }
  function el(tag, cls, txt) { var e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; }
  function when(s) { var d = new Date(s); return (d.getMonth() + 1) + '월 ' + d.getDate() + '일 ' + ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2); }
  function ymd(s) { var p = s.split('-'); return p[0] + '년 ' + (+p[1]) + '월 ' + (+p[2]) + '일'; }
  var KO = { 'Invalid login credentials': '아이디 또는 비밀번호가 맞지 않습니다.', 'User already registered': '이미 쓰고 있는 아이디입니다. 다른 아이디를 적어 주세요.',
    'SD_FULL': '관리자 아이디는 2개까지 만들 수 있습니다. 이미 2개가 있어 더 만들 수 없습니다. 로컬핀에 말씀해 주세요.',
    'SD_BAD_CODE': '가입 코드가 맞지 않습니다. 로컬핀에서 받은 코드를 확인해 주세요.', 'Database error saving new user': '가입 코드가 맞지 않습니다. 로컬핀에서 받은 코드를 확인해 주세요.' };
  function ko(e) { var m = (e && e.message) || String(e); for (var k in KO) if (m.indexOf(k) >= 0) return KO[k]; return '문제가 생겼습니다: ' + m; }

  // ── 신청 목록 ──
  function demoRows() {
    var t = Date.now(), D = function (h) { return new Date(t - h * 36e5).toISOString(); };
    return [
      { id: 3, created_at: D(2), name: '[예시] 김○○', phone: '010-0000-0000', due_date: '2027-02-14', start_date: '2027-03-01', weeks: '3주', carecenter: '2주', first_birth: '네, 첫 출산이에요', kids: null, address: '수원시 영통구 매탄동', pets: '없음', topics: ['정부지원(바우처)', '본인 부담금'], message: '첫째라 무엇부터 해야 할지 모르겠어요.', status: '신규', admin_memo: null },
      { id: 2, created_at: D(26), name: '[예시] 이○○', phone: '010-0000-0000', due_date: '2027-03-02', start_date: '2027-03-04', weeks: '상담 후 정할게요', carecenter: '이용 안 함', first_birth: '아니요', kids: '4살 1명', address: '수원시 권선구 금곡동', pets: '고양이 1마리', topics: ['관리사 배정', '예약 가능 여부'], message: null, status: '연락함', admin_memo: '12/20 통화, 표준 기간 생각 중. 12/27 다시 연락' },
      { id: 1, created_at: D(70), name: '[예시] 박○○', phone: '010-0000-0000', due_date: '2027-01-20', start_date: '2027-02-10', weeks: '2주', carecenter: '2주', first_birth: '네, 첫 출산이에요', kids: null, address: '수원시 장안구 정자동', pets: '없음', topics: ['이용 기간'], message: '바우처 끝난 뒤 2주 연장 원해요.', status: '예약 확정', admin_memo: null }
    ];
  }
  async function load() {
    if (DEMO) ALL = ALL.length ? ALL : demoRows();
    else { var r = await sb.from('sd_apply').select('*').order('created_at', { ascending: false }); if (r.error) { $('apList').textContent = '신청 목록을 불러오지 못했습니다: ' + r.error.message; return; } ALL = r.data; }
    var cs = $('apFSvc'), cur = cs.value, seen = {};
    while (cs.options.length > 1) cs.remove(1);
    ALL.forEach(function (r) { (r.topics || []).forEach(function (t) { if (!seen[t]) { seen[t] = 1; cs.add(new Option(t, t)); } }); });
    cs.value = seen[cur] ? cur : '';
    draw();
  }
  function stats() {
    var box = $('apStats'); box.textContent = '';
    [''].concat(ST).forEach(function (s) {
      var n = ALL.filter(function (r) { return !s || r.status === s; }).length, b = el('button', 'ap-st' + (s === fSt ? ' on' : '') + (s === '신규' && n ? ' hot' : ''));
      b.type = 'button'; b.appendChild(el('small', '', s || '전체')); b.appendChild(el('b', '', n));
      b.onclick = function () { fSt = s; draw(); }; box.appendChild(b);
    });
    var nw = ALL.filter(function (r) { return r.status === '신규'; }).length; $('apNew').textContent = '새 신청 ' + nw; $('apNew').hidden = !nw;
    $('apCount').textContent = ALL.length + '건';
  }
  function rows() {
    var c = $('apFSvc').value, q = $('apQ').value.trim().replace(/-/g, '');
    return ALL.filter(function (r) { return (!fSt || r.status === fSt) && (!c || (r.topics || []).indexOf(c) >= 0) && (!q || (r.name + r.phone.replace(/-/g, '')).indexOf(q) >= 0); });
  }
  function draw() {
    stats(); var box = $('apList'); box.textContent = '';
    var list = rows(), year = Date.now() - 365 * 864e5;
    if (!list.length) { box.appendChild(el('p', 'ad-none', ALL.length ? '조건에 맞는 신청이 없습니다.' : '아직 들어온 신청이 없습니다.')); return; }
    list.forEach(function (r) {
      var card = el('div', 'ap-card' + (r.status === '신규' ? ' is-new' : ''));
      var top = el('div', 'ap-top'); top.appendChild(el('span', 'ap-badge s' + ST.indexOf(r.status), r.status)); top.appendChild(el('b', 'ap-svc', (r.topics || []).join(' · ')));
      if (new Date(r.created_at).getTime() < year) top.appendChild(el('span', 'ap-old', '1년 지남'));
      top.appendChild(el('time', '', when(r.created_at)));
      var who = el('div', 'ap-who'); who.appendChild(el('strong', '', r.name));
      var tel = el('a', 'ap-call', r.phone); tel.href = 'tel:' + r.phone.replace(/-/g, ''); who.appendChild(tel);
      var sms = el('a', 'ap-sms', '문자'); sms.href = 'sms:' + r.phone.replace(/-/g, ''); who.appendChild(sms);
      card.appendChild(top); card.appendChild(who);
      var info = el('dl', 'ap-info');
      [['출산 예정일', r.due_date && ymd(r.due_date)], ['시작 희망일', r.start_date && ymd(r.start_date)], ['이용 기간', r.weeks], ['조리원', r.carecenter],
       ['첫 출산', r.first_birth === '아니요' ? '아니요' + (r.kids ? ' (자녀 ' + r.kids + ')' : '') : r.first_birth && '네'], ['주소', r.address], ['반려동물', r.pets]]
        .forEach(function (x) { if (x[1]) { var d = el('div'); d.appendChild(el('dt', '', x[0])); d.appendChild(el('dd', '', x[1])); info.appendChild(d); } });
      card.appendChild(info);
      if (r.message) card.appendChild(el('p', 'ap-q', '“' + r.message + '”'));
      var ed = el('div', 'ap-ed'), sel = el('select'); sel.setAttribute('aria-label', '진행 상태');
      ST.forEach(function (s) { var o = new Option(s, s); o.selected = s === r.status; sel.add(o); });
      var memo = el('textarea'); memo.rows = 2; memo.maxLength = 1000; memo.placeholder = '통화 내용, 다음 연락일 등'; memo.value = r.admin_memo || ''; memo.setAttribute('aria-label', '메모');
      var save = el('button', 'ad-b', '저장'), del = el('button', 'ad-b del', '지우기'), note = el('span', 'ap-saved');
      save.type = del.type = 'button';
      save.onclick = async function () {
        var up = { status: sel.value, admin_memo: memo.value.trim() || null, updated_at: new Date().toISOString() };
        if (!DEMO) { var x = await sb.from('sd_apply').update(up).eq('id', r.id); if (x.error) { note.textContent = '저장 안 됨: ' + x.error.message; return; } }
        Object.assign(r, up); note.textContent = '저장했습니다'; setTimeout(draw, 700);
      };
      del.onclick = async function () {
        if (!confirm(r.name + '님의 신청을 지울까요?\n지우면 되돌릴 수 없습니다.')) return;
        if (!DEMO) { var x = await sb.from('sd_apply').delete().eq('id', r.id); if (x.error) return alert('지우지 못했습니다: ' + x.error.message); }
        ALL.splice(ALL.indexOf(r), 1); draw();
      };
      ed.appendChild(sel); ed.appendChild(memo); var bt = el('div', 'ap-bt'); bt.appendChild(note); bt.appendChild(save); bt.appendChild(del); ed.appendChild(bt);
      card.appendChild(ed); box.appendChild(card);
    });
  }
  function csv() {
    var head = ['신청일', '성함', '연락처', '출산 예정일', '시작 희망일', '이용 기간', '조리원', '첫 출산', '자녀 나이', '주소', '반려동물', '궁금한 내용', '요청사항', '진행 상태', '메모'], q = function (v) { return '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"'; };
    var lines = [head.map(q).join(',')].concat(rows().map(function (r) { return [new Date(r.created_at).toLocaleString('ko-KR'), r.name, r.phone, r.due_date, r.start_date, r.weeks, r.carecenter, r.first_birth, r.kids, r.address, r.pets, (r.topics || []).join(', '), r.message, r.status, r.admin_memo].map(q).join(','); }));
    var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['﻿' + lines.join('\r\n')], { type: 'text/csv' }));
    a.download = '상담 신청_' + new Date().toISOString().slice(0, 10) + '.csv'; a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
  }
  function enter(name) {
    $('adWho').textContent = name; view('vApp');
    if (!started) { started = true; $('apFSvc').onchange = draw; $('apQ').oninput = draw; $('apCsv').onclick = csv; }
    load();
  }

  // ── 로그인·회원가입 ──
  function who(u) { var m = u.user_metadata || {}; return (m.name || u.email.split('@')[0]) + ' (' + u.email.split('@')[0] + ')'; }
  function side(w) { $('lgForm').hidden = w !== 'login'; $('jnForm').hidden = w !== 'join'; msg('lgMsg'); msg('jnMsg'); (w === 'join' ? $('jnName') : $('lgId')).focus(); }
  [].slice.call(document.querySelectorAll('[data-go]')).forEach(function (b) { b.onclick = function () { side(b.getAttribute('data-go')); }; });
  var saved = localStorage.getItem('sdAdminId'); if (saved) { $('lgId').value = saved; $('lgRem').checked = true; }
  if (/[?&]join=1/.test(location.search)) side('join');

  if (DEMO && !/[?&]login=1/.test(location.search)) { $('adOut').onclick = function () { view('vAuth'); }; return enter('예시 원장 (example)'); }
  if (DEMO) return view('vAuth');
  if (!C.url || !C.key || !window.supabase) return view('vOff');
  sb = window.supabase.createClient(C.url, C.key, { auth: { storageKey: 'sd-admin-auth' } });

  $('lgForm').onsubmit = async function (e) {
    e.preventDefault(); var id = $('lgId').value.trim().toLowerCase(), b = this.querySelector('button[type=submit]'); b.disabled = true; msg('lgMsg', '');
    var r = await sb.auth.signInWithPassword({ email: id + DOM, password: $('lgPw').value });
    b.disabled = false; if (r.error) return msg('lgMsg', ko(r.error));
    if ($('lgRem').checked) localStorage.setItem('sdAdminId', id); else localStorage.removeItem('sdAdminId');
    $('lgPw').value = ''; enter(who(r.data.user));
  };
  $('jnForm').onsubmit = async function (e) {
    e.preventDefault();
    var nm = $('jnName').value.trim(), id = $('jnId').value.trim().toLowerCase(), pw = $('jnPw').value, code = $('jnCode').value.trim().toUpperCase();
    if (!nm) return msg('jnMsg', '이름을 적어 주세요.');
    if (!/^[a-z0-9]{4,20}$/.test(id)) return msg('jnMsg', '아이디는 영문 소문자와 숫자로 4~20자까지 적어 주세요.');
    if (pw.length < 8) return msg('jnMsg', '비밀번호는 8자 이상으로 정해 주세요.');
    if (pw !== $('jnPw2').value) return msg('jnMsg', '두 비밀번호가 서로 다릅니다.');
    if (!code) return msg('jnMsg', '로컬핀에서 받은 가입 코드를 적어 주세요.');
    var b = this.querySelector('button[type=submit]'); b.disabled = true; msg('jnMsg', '가입하는 중입니다…', true);
    var r = await sb.auth.signUp({ email: id + DOM, password: pw, options: { data: { name: nm, code: code } } });
    b.disabled = false;
    if (r.error) return msg('jnMsg', ko(r.error));
    if (!r.data.session) return msg('jnMsg', '가입은 됐지만 바로 들어가지 못했습니다. 로그인 화면에서 다시 로그인해 주세요.');
    this.reset(); localStorage.setItem('sdAdminId', id); enter(who(r.data.user));
  };
  $('adOut').onclick = async function () { await sb.auth.signOut(); $('lgId').value = localStorage.getItem('sdAdminId') || ''; $('lgRem').checked = !!$('lgId').value; view('vAuth'); side('login'); };
  sb.auth.getSession().then(function (r) { var s = r.data.session; if (s) enter(who(s.user)); else view('vAuth'); });
})();
