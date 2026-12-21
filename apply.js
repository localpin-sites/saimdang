// 상담 신청서 (네이버 예약 추가 정보와 같은 항목): 궁금한 내용 미리 고르기(data-pick, ?pick=), 보내기(Supabase에 넣기만, 남의 신청은 못 읽음)
(function () {
  var C = window.SD_SB || {}, f = document.getElementById('applyForm');
  if (!f) return;
  var msg = document.getElementById('apMsg'), done = document.getElementById('apDone'), btn = document.getElementById('apSend');
  function tops() { return [].slice.call(f.querySelectorAll('input[name=topic]')); }
  function pick(v) { tops().forEach(function (c) { if (c.value === v) c.checked = true; }); }
  window.sdPick = pick;
  document.addEventListener('click', function (e) { var a = e.target.closest('[data-pick]'); if (a) pick(a.getAttribute('data-pick')); });
  try { var q = new URLSearchParams(location.search).get('pick'); if (q) pick(q); } catch (e) {}
  function say(t, ok) { msg.textContent = t || ''; msg.className = 'ap-msg' + (ok ? ' ok' : ''); msg.hidden = !t; }
  var ph = document.getElementById('apPhone');
  ph.addEventListener('input', function () {
    var d = ph.value.replace(/\D/g, '').slice(0, 11);
    ph.value = d.length < 4 ? d : d.length < 8 ? d.slice(0, 3) + '-' + d.slice(3) : d.slice(0, 3) + '-' + d.slice(3, d.length - 4) + '-' + d.slice(-4);
  });
  var kidsF = document.getElementById('apKidsF');
  f.first.addEventListener('change', function () { var first = f.first.value.indexOf('네') === 0; kidsF.classList.toggle('off', first); f.kids.disabled = first; if (first) f.kids.value = ''; });
  var NAVER = '네이버 예약으로 상담을 신청해 주세요.';
  f.addEventListener('submit', function (e) {
    e.preventDefault();
    if (f.website.value) return;                                   // 자동 등록 막기
    var row = { name: f.nm.value.trim(), phone: ph.value.trim(), due_date: f.due.value || null, start_date: f.start.value || null,
                weeks: f.weeks.value, carecenter: f.cc.value, first_birth: f.first.value, kids: f.kids.value.trim() || null,
                address: f.addr.value.trim(), pets: f.pets.value.trim(),
                topics: tops().filter(function (c) { return c.checked; }).map(function (c) { return c.value; }),
                message: f.msg.value.trim() || null, agree: f.agree.checked };
    if (!row.name) return say('성함을 적어 주세요.'), f.nm.focus();
    if (!/^0\d{1,2}-?\d{3,4}-?\d{4}$/.test(row.phone)) return say('연락처를 확인해 주세요. 예) 010-1234-5678'), ph.focus();
    if (!row.due_date) return say('출산 예정일을 골라 주세요.'), f.due.focus();
    if (!row.start_date) return say('서비스 시작 희망일을 골라 주세요. 정해지지 않았다면 대략적인 날짜를 골라 주세요.'), f.start.focus();
    if (!row.weeks) return say('산후관리 이용 희망 기간을 골라 주세요.'), f.weeks.focus();
    if (!row.carecenter) return say('출산 후 조리원 이용 여부를 골라 주세요.'), f.cc.focus();
    if (!row.first_birth) return say('첫 출산인지 골라 주세요.'), f.first.focus();
    if (!row.address) return say('서비스 받으실 주소를 적어 주세요. 동네까지만 적으셔도 돼요.'), f.addr.focus();
    if (!row.pets) return say('반려동물이 있는지 적어 주세요. 없으면 "없음"이라고 적어 주세요.'), f.pets.focus();
    if (!row.topics.length) return say('상담 때 궁금한 내용을 하나 이상 골라 주세요.');
    if (!row.agree) return say('개인정보 수집·이용에 동의해 주셔야 신청할 수 있습니다.');
    if (/[?&]demo=1/.test(location.search)) { f.hidden = true; done.hidden = false; return; }
    if (!C.url || !C.key) return say('지금은 온라인 신청을 준비 중입니다. ' + NAVER);
    btn.disabled = true; say('보내는 중입니다…', true);
    fetch(C.url + '/rest/v1/sd_apply', { method: 'POST', headers: { apikey: C.key, 'Content-Type': 'application/json', Prefer: 'return=minimal' }, body: JSON.stringify(row) })
      .then(function (r) { if (!r.ok) throw 0; f.hidden = true; done.hidden = false; say(''); done.scrollIntoView({ behavior: 'smooth', block: 'center' }); })
      .catch(function () { say('신청이 전송되지 않았습니다. 잠시 후 다시 시도하시거나 ' + NAVER); })
      .then(function () { btn.disabled = false; });
  });
  document.getElementById('apAgain').onclick = function () { f.reset(); f.kids.disabled = false; kidsF.classList.remove('off'); f.hidden = false; done.hidden = true; };
})();
