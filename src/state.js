/* ============================================================
   DAMI VIP JAPANESE — state, rotation, tutor engine
   ============================================================ */
var TVS = (function () {
  var KEY = 'dvj_state_v1';
  var EPOCH = new Date(2026, 10, 30); /* 2026-11-30 = Day 1 */

  function dstr(d) {
    return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2);
  }
  function seed() {
    return {
      v: 2,
      plan: 'PLATINUM',
      creditsUsed: 12, creditsTotal: 40,
      streak: 6, lastActive: '2026-11-29',
      cefr: 'B1+', score: 72,
      tests: [
        { d: '2026-11-24', score: 64, tag: 'daily' },
        { d: '2026-11-25', score: 66, tag: 'food' },
        { d: '2026-11-26', score: 69, tag: 'travel' },
        { d: '2026-11-27', score: 67, tag: 'realestate' },
        { d: '2026-11-28', score: 73, tag: 'sapporo' },
        { d: '2026-11-29', score: 72, tag: 'travel' }
      ],
      weak: ['축약(てる·ちゃう) 듣기', '〜てみてもいいですか？ 공손한 요청', '문장 길이·속도'],
      weights: { sapporo: 1.2, food: 1.05 },
      feedback: [
        {
          d: '2026-11-27',
          focus: ['sapporo', 'food'],
          note: '일상 회화 듣기·말하기를 자신 있게 하고 싶어요.',
          reaction: '일상 회화 · 식당/약속 비중 상향 반영 완료 (+20%p)',
          booths: ['cafe', 'shopping', 'restaurant']
        }
      ],
      dayShift: 0,
      sessions: 41, msgCount: 268, xp: 1840,
      lastBoothDay: null,
      completedTestDate: null,
      /* 오늘의 학습 순서(변우석 가이드) 3단계 완료 기록 — 날짜만 저장 */
      practice: { word: null, call: null, free: null, phone: null },
      curriculum: { version: 'v1.0', applied: [], updatedAt: '2026-11-26' },
      pendingProposal: null,
      placement: null,
      allHands: null,
      /* 🎬 영상 쉐도잉 시어터 — 선택 영상·코스 단계·자막모드·속도·반복·무기 창고 저장·오늘 진행 */
      theater: {
        videoId: null, step: 0, subMode: 'both', rate: 1, loop: false,
        saved: [], progress: null
      },
      lastReaction: { text: '일상 회화 · 식당/약속 비중 상향 반영 완료 (+20%p)', at: '2026-12-30', by: '조인성 원장' }
    };
  }

  var S;
  try {
    var raw = localStorage.getItem(KEY);
    S = raw ? JSON.parse(raw) : seed();
  } catch (e) { S = seed(); }
  if (!S || !S.tests) S = seed();
  if (!S.curriculum) S.curriculum = { version: 'v1.0', applied: [], updatedAt: '2026-11-26' };
  if (S.pendingProposal === undefined) S.pendingProposal = null;
  if (!S.practice) S.practice = { word: null, call: null, free: null, phone: null };
  /* 🎬 시어터 상태 마이그레이션 (기존 사용자 localStorage에도 자동 추가) */
  /* 기본 자막 모드는 'both'(영+한) — 열자마자 자막이 보이게. 저장값이 이상하면 'both' 로 보정하고,
     'none'(무자막)은 사용자가 직접 고른 세션 안에서만 유효하다(여는 순간엔 openTheater 가 다시 'both' 로 켠다). */
  if (!S.theater) S.theater = { videoId: null, step: 0, subMode: 'both', rate: 1, loop: false, saved: [], progress: null };
  if (!S.theater.saved) S.theater.saved = [];
  if (S.theater.progress === undefined) S.theater.progress = null;
  if (typeof S.theater.step !== 'number') S.theater.step = 0;
  if (['none', 'ja', 'both', 'ko'].indexOf(S.theater.subMode) < 0) S.theater.subMode = 'both';
  if (!S.theater.rate) S.theater.rate = 1;
  if (typeof S.theater.loop !== 'boolean') S.theater.loop = false;

  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { }
  }
  save();

  /* ---------------- date & rotation ---------------- */
  function today() {
    var n = new Date();
    return new Date(n.getFullYear(), n.getMonth(), n.getDate());
  }
  function activeDate() {
    var d = today();
    d.setDate(d.getDate() + (S.dayShift || 0));
    return d;
  }
  function dayNo() {
    return Math.round((activeDate() - EPOCH) / 86400000);
  }
  function weightOf(sc) {
    var w = S.weights || {};
    return Math.max(w[sc.group] || 0, w[sc.tag] || 0, 1);
  }
  function topFocus() {
    var w = S.weights || {}, best = null, bv = 1;
    Object.keys(w).forEach(function (k) { if (w[k] > bv) { bv = w[k]; best = k; } });
    return best;
  }
  function focusMeta(id) {
    for (var i = 0; i < FOCUS_OPTIONS.length; i++) if (FOCUS_OPTIONS[i].id === id) return FOCUS_OPTIONS[i];
    return null;
  }

  function pickFor(day) {
    var n = SCENARIOS.length, start = ((day * 3) % n + n) % n;
    return [SCENARIOS[start], SCENARIOS[(start + 1) % n], SCENARIOS[(start + 2) % n]];
  }

  /* ---------------- 여행 실전 모드 ----------------
     2026-12-25~29 여행. 출발 2주 전(12/11)부터는 첫 화면 추천 부스에
     입국심사·호텔·이자카야 같은 현지 실전 케이스를 최소 2곳 배치한다. */
  function tripInfo() {
    var t = today();
    function parse(s) { var p = String(s).split('-'); return new Date(+p[0], +p[1] - 1, +p[2]); }
    var s = parse(TRIP_START), e = parse(TRIP_END);
    var toStart = Math.round((s - t) / 86400000);
    var toEnd = Math.round((e - t) / 86400000);
    return {
      start: TRIP_START, end: TRIP_END, toStart: toStart, toEnd: toEnd,
      active: toStart <= 14 && toEnd >= 0,
      label: toStart > 0 ? 'D-' + toStart : toStart === 0 ? 'D-DAY' : (toEnd >= 0 ? '여행 중' : '여행 완료'),
      city: (typeof TRIP !== 'undefined' && TRIP.city) || '일본',
      cases: (typeof TRIP !== 'undefined' && TRIP.cases) || ['immigration', 'hotel', 'izakaya']
    };
  }
  var TRIP_START = '2026-11-01', TRIP_END = '2026-11-05';

  /* 오늘 날짜에 지정 부스가 있으면(DAILY.plan) 그 3곳을 쓴다. 없으면 날짜 로테이션. */
  function plannedBooths() {
    var d = dstr(activeDate());
    if (typeof DAILY === 'undefined' || !DAILY.plan) return null;
    var p = DAILY.plan[d];
    if (!p || !p.booths) return null;
    var out = [];
    p.booths.forEach(function (id) {
      var s = scenarioById(id);
      if (s && out.indexOf(s) < 0) out.push(s);
    });
    return out.length ? out : null;
  }

  /* returns [{ booth, scenario, rec, trip }] */
  function getBooths() {
    var day = dayNo();
    var planned = plannedBooths();
    var picks = (planned || pickFor(day)).slice();
    while (picks.length < BOOTHS.length) picks.push(pickFor(day)[picks.length]);
    var tag = topFocus();
    var recId = null;
    if (tag) {
      var inPicks = picks.filter(function (p) { return p.group === tag || p.tag === tag; });
      if (inPicks.length) {
        recId = inPicks[0].id;
      } else if (!planned) {
        /* swap the lowest-weight pick with a focused scenario */
        var cand = null;
        for (var i = 0; i < SCENARIOS.length; i++) {
          var s = SCENARIOS[i];
          if ((s.group === tag || s.tag === tag) && picks.indexOf(s) < 0) { cand = s; break; }
        }
        if (cand) {
          var li = 0, lw = 9;
          picks.forEach(function (p, idx) { var w = weightOf(p); if (w < lw) { lw = w; li = idx; } });
          picks[li] = cand; recId = cand.id;
        }
      }
    }
    /* 오늘 지정 부스(DAILY.plan)가 있으면 그 3곳을 그대로 두고, 관심 가중치가 하나도 안 맞으면 첫 부스를 원장 추천으로 */
    if (planned && !recId) recId = picks[0].id;

    /* 여행 전 2주: 현지 실전 케이스 최소 2곳 보장 + 여행 케이스에 배지 */
    var trip = tripInfo(), tripIds = {};
    if (trip.active) {
      var order = [], k = Math.abs(day) % trip.cases.length;
      for (var ci = 0; ci < trip.cases.length; ci++) order.push(trip.cases[(k + ci) % trip.cases.length]);
      var have = picks.filter(function (p) { return p.group === 'sapporo'; }).length;
      for (var oi = 0; oi < order.length && have < 2; oi++) {
        var c2 = scenarioById(order[oi]);
        if (!c2 || picks.indexOf(c2) >= 0) continue;
        var li2 = -1, lw2 = 99;
        picks.forEach(function (p, idx) {
          if (p.group === 'sapporo') return;
          var w2 = weightOf(p);
          if (w2 < lw2) { lw2 = w2; li2 = idx; }
        });
        if (li2 < 0) break;
        picks[li2] = c2; have++;
      }
      picks.forEach(function (p) { if (p.group === 'sapporo') tripIds[p.id] = 1; });
      /* 원장 추천이 교체로 사라졌으면 여행 케이스를 추천으로 */
      if (recId && !picks.some(function (p) { return p.id === recId; })) recId = null;
      if (!recId) {
        var firstTrip = picks.filter(function (p) { return tripIds[p.id]; })[0];
        if (firstTrip) recId = firstTrip.id;
      }
    }

    return BOOTHS.map(function (b, i) {
      return { booth: b, scenario: picks[i], rec: picks[i].id === recId, day: day, trip: !!tripIds[picks[i].id] };
    });
  }

  function scenarioById(id) {
    for (var i = 0; i < SCENARIOS.length; i++) if (SCENARIOS[i].id === id) return SCENARIOS[i];
    return null;
  }
  function dateLabel(d) {
    var dd = d || activeDate();
    var w = ['일', '월', '화', '수', '목', '금', '토'][dd.getDay()];
    return (dd.getMonth() + 1) + '월 ' + dd.getDate() + '일 (' + w + ')';
  }

  /* ---------------- level ---------------- */
  function cefrOf(score) {
    if (score >= 90) return 'B2+';
    if (score >= 82) return 'B2';
    if (score >= 74) return 'B1+';
    if (score >= 62) return 'B1';
    if (score >= 50) return 'A2+';
    return 'A2';
  }
  function latestTest() { return S.tests.length ? S.tests[S.tests.length - 1] : null; }

  function addTest(score, tag) {
    var d = dstr(today());
    var ex = null;
    S.tests.forEach(function (t) { if (t.d === d) ex = t; });
    if (ex) { ex.score = score; ex.tag = tag || ex.tag; }
    else S.tests.push({ d: d, score: score, tag: tag || 'travel' });
    S.score = score; S.cefr = cefrOf(score);
    S.completedTestDate = d;
    S.xp += 40;
    touch();
    save();
  }

  /* ---------------- weekly summary ---------------- */
  function weekSummary() {
    var tests = S.tests.slice(-6);
    var days = {}, sum = 0, byTag = {};
    tests.forEach(function (t) {
      days[t.d] = 1; sum += t.score;
      byTag[t.tag] = byTag[t.tag] || { n: 0, s: 0 };
      byTag[t.tag].n++; byTag[t.tag].s += t.score;
    });
    var avg = tests.length ? Math.round(sum / tests.length) : 0;
    var tagNames = { daily: '일상 회화', food: '식당·카페', shopping: '쇼핑·여행', listening: '리스닝·쉐도잉' };
    var ordered = Object.keys(byTag).map(function (k) { return { k: k, a: byTag[k].s / byTag[k].n }; }).sort(function (a, b) { return b.a - a.a; });
    var strong = ordered.slice(0, 2).map(function (o) { return tagNames[o.k] || o.k; });
    var weak = ordered.slice(-1).map(function (o) { return tagNames[o.k] || o.k; });
    return {
      days: Object.keys(days).length,
      avg: avg,
      delta: tests.length > 1 ? (tests[tests.length - 1].score - tests[0].score) : 0,
      strong: strong,
      weak: weak.length ? weak : ['비즈니스 표현'],
      weakPoints: S.weak.slice(0, 3),
      totalSessions: S.sessions,
      cefr: S.cefr
    };
  }

  /* ---------------- weekly feedback ---------------- */
  function saveFeedback(focusIds, note) {
    var w = {};
    var names = [];
    focusIds.forEach(function (id) {
      var f = focusMeta(id); if (!f) return;
      w[f.tag] = Math.max(w[f.tag] || 1, f.boost);
      names.push(f.label);
    });
    if (!Object.keys(w).length) return null;
    S.weights = w;
    var pct = Math.round((Math.max.apply(null, Object.keys(w).map(function (k) { return w[k]; })) - 1) * 100);
    var reaction = names.slice(0, 2).join(' · ') + ' 비중 상향 반영 완료 (+' + pct + '%p)';
    var entry = { d: dstr(today()), focus: focusIds.slice(), note: note || '', reaction: reaction, booths: getBooths().map(function (b) { return b.scenario.id; }) };
    S.feedback.push(entry);
    S.lastReaction = { text: reaction, at: dstr(today()), by: '조인성 원장' };
    S.consultBooked = true;
    touch(); save();
    return entry;
  }

  /* ---------------- 커리큘럼 업그레이드 제안 (수시 · 원장실 결재) ---------------- */
  var TAG_NAMES = { daily: '일상 회화', food: '식당·카페', shopping: '쇼핑·여행', listening: '리스닝·쉐도잉' };
  function curVersion() { return (S.curriculum && S.curriculum.version) || 'v1.0'; }
  function bumpVersion(v) {
    var m = /^v(\d+)\.(\d+)$/.exec(v || 'v1.0');
    return 'v' + (m ? m[1] : 1) + '.' + ((m ? +m[2] : 0) + 1);
  }
  function makeProposal(reason) {
    var w = weekSummary();
    var latest = latestTest();
    var weak0 = (S.weak && S.weak[0]) || '축약 듣기';
    var latestTag = latest ? (TAG_NAMES[latest.tag] || latest.tag) : '여행';
    var ver = bumpVersion(curVersion());
    var summary = '오늘은 목요일입니다. ' + weak0 + '이 좋아졌고, 이제 “〜でお願いします”(~로 부탁합니다)와 “〜ことにしました”(하기로 했어요)이 남았습니다. 지난 테스트(' + latestTag + ') 흐름과 다미 대표님 관심사(일상 회화·듣기)를 함께 반영했습니다.';
    var discussion = [
      ['analyst', '최근 6회 평균 ' + w.avg + '점, 상승폭 ' + (w.delta >= 0 ? '+' : '') + w.delta + '점입니다. ' + weak0 + ' 쪽이 확실히 좋아졌어요.'],
      ['tutor', '오늘 아침 패턴 두 개 — 〜でお願いします와 〜ことにしました — 를 오늘 부스에서 바로 확인하죠.'],
      ['scenario', '카페·쇼핑·식당/약속 케이스를 오늘 부스에 넣었습니다. 듣기·말하기가 약하다고 하셔서 짧고 자주 쓰는 장면으로 골랐어요.'],
      ['concierge', '목요일 아침은 15분이 한계니, 부스 1곳과 전화 1회로 묶어 제가 안내하겠습니다.'],
      ['principal', '두 안으로 정리해 다미 대표님께 올립니다. 선택과 결재는 다미 대표님이 하십니다.']
    ];
    var options = [
      { id: 'A', emoji: '🎤', name: '쉐도잉·듣기 집중 업그레이드', short: '쉐도잉·듣기 집중',
        desc: '카페·쇼핑·식당/약속 케이스를 부스에 배치하고, 〜でお願いします·〜ことにしました를 상황 안에서 계속 꺼내 씁니다.',
        weights: { daily: 1.95, food: 1.6, shopping: 1.35 },
        focus: ['☕ 일상 회화', '🍽️ 식당·카페', '🛍️ 쇼핑·여행'],
        effect: '부스 추천이 일상·식당 중심으로 바뀝니다 (가중치 1.95)' },
      { id: 'B', emoji: '🎧', name: '실전 인터뷰·속도 적응 업그레이드', short: '실전 인터뷰 적응',
        desc: '원어민 인터뷰 영상(쉐도잉 시어터)과 쇼핑·식당 실전 케이스로 난이도를 끌어올려 자연 속도에 적응합니다.',
        weights: { daily: 1.6, shopping: 1.7, food: 1.5 },
        focus: ['🛍️ 쇼핑·여행', '☕ 일상 회화'],
        effect: '부스 추천이 쇼핑·일상 중심으로 바뀝니다 (가중치 1.7)' }
    ];
    return { id: 'p' + new Date().getTime(), ver: ver, from: curVersion(), at: dstr(today()), reason: reason || 'office',
      summary: summary, discussion: discussion, options: options, avg: w.avg, delta: w.delta, weak: weak0 };
  }
  function queueProposal(reason) {
    if (S.pendingProposal) return S.pendingProposal;
    S.pendingProposal = makeProposal(reason);
    save();
    return S.pendingProposal;
  }
  function applyProposal(optionId) {
    var p = S.pendingProposal; if (!p) return null;
    var opt = null;
    for (var i = 0; i < p.options.length; i++) if (p.options[i].id === optionId) opt = p.options[i];
    if (!opt) return null;
    var w = {};
    Object.keys(opt.weights).forEach(function (k) { w[k] = opt.weights[k]; });
    S.weights = w;
    S.curriculum.version = p.ver;
    S.curriculum.updatedAt = dstr(today());
    S.curriculum.applied = (S.curriculum.applied || []).concat([{ ver: p.ver, option: opt.id, name: opt.name, at: dstr(today()), reason: p.reason }]);
    S.lastReaction = { text: '커리큘럼 ' + p.ver + ' 적용 · ' + opt.short, at: dstr(today()), by: '조인성 원장' };
    S.pendingProposal = null;
    touch(); save();
    return { ver: p.ver, option: opt, from: p.from };
  }

  function touch() {
    var d = dstr(today());
    if (S.lastActive !== d) {
      var prev = new Date(S.lastActive);
      var diff = Math.round((today() - prev) / 86400000);
      S.streak = diff === 1 ? (S.streak || 0) + 1 : 1;
      S.lastActive = d;
    }
  }

  /* ============================================================
     엄격 채점 엔진 (문법 · 어휘 · 문맥 · 유창성 4축)
     - 무의미한 단답 · 동문서답 · 문법 오류 → 20~55점대
     - 틀리지 않은 평범한 문장            → 60~75점대
     - 문법·어휘·맥락이 모두 좋은 문장    → 85~95점대
     감점 사유와 교정 문장을 함께 돌려준다.
     ============================================================ */
  function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
  function bandOf(score) {
    if (score >= 85) return { key: 'excellent', label: '우수', note: '문법·어휘·맥락이 모두 갖춰진 문장입니다.' };
    if (score >= 70) return { key: 'good', label: '양호', note: '의미는 통합니다. 표현을 조금만 다듬으면 85점대입니다.' };
    if (score >= 56) return { key: 'fair', label: '보통', note: '틀리지는 않았지만 짧고 평범합니다. 이유나 구체적인 정보를 한 가지 더 붙여 보세요.' };
    if (score >= 40) return { key: 'weak', label: '기초 부족', note: '빈약하거나 틀린 부분이 있습니다. 교정 문장을 그대로 한 번 말해 보세요.' };
    return { key: 'poor', label: '미달', note: '답이 거의 없거나 질문과 무관합니다. 최소 한 문장으로 다시 답해 보세요.' };
  }

  var LEVEL_MIN_WORDS = { A1: 4, A2: 6, B1: 8, B2: 11, C1: 14 };

  /* ============================================================
     일본어 채점 엔진 — 정확/부분 엄격 채점 (구두점 무감점)
     · 日本語の句読点(。、！？「」『』)・空白は採点しない
     · 모델 문장이 있으면(쉐도잉) 글자 2-gram Dice 유사도로 정확/부분 채점
     · 없으면(롤플레이) 핵심 단어(keys) 충족도·길이로 채점
     ============================================================ */
  function jaNorm(s) {
    var t = String(s == null ? '' : s);
    try { t = t.normalize('NFKC'); } catch (e) { }
    return t.toLowerCase().replace(/[\s\u3000。、，．！？「」『』・…,.!?~〜\-－'"’”()（）:：;；]+/g, '');
  }
  function jaDice(a, b) {
    if (!a || !b) return 0;
    if (a === b) return 1;
    if (a.length < 2 || b.length < 2) return 0;
    var pa = {}, pb = {}, i, g;
    for (i = 0; i < a.length - 1; i++) { g = a.substr(i, 2); pa[g] = (pa[g] || 0) + 1; }
    for (i = 0; i < b.length - 1; i++) { g = b.substr(i, 2); pb[g] = (pb[g] || 0) + 1; }
    var hit = 0, tot = 0;
    Object.keys(pa).forEach(function (k) { if (pb[k]) hit += Math.min(pa[k], pb[k]); });
    Object.keys(pa).forEach(function (k) { tot += pa[k]; });
    Object.keys(pb).forEach(function (k) { tot += pb[k]; });
    return tot ? (2 * hit) / tot : 0;
  }
  var JA_KANA = /[\u3041-\u3096\u30a1-\u30fa\u30fc]/;
  var JA_CHAR = /[\u3041-\u3096\u30a1-\u30fa\u30fc\u4e00-\u9fff]/;
  var JA_STOP = {};
  ('の に は を が と で も や から まで より です ます ました いました して いる ある こと もの これ それ あれ この その あの ん な ね よ か わ けど でも そして そう ちょっと まあ なんか え あ うん はい いいえ そして それで').split(' ').forEach(function (w) { JA_STOP[w] = 1; });

  /* 문장 하나를 채점한다. opt = {keys, level, minWords(최소 글자수), mode, intent, model} */
  function grade(text, opt) {
    opt = opt || {};
    var raw = String(text == null ? '' : text).replace(/\s+/g, ' ').trim();
    var level = opt.level || 'N4';
    var minC = opt.minWords || 6;
    var issues = [];
    if (!raw) {
      return { score: 0, band: bandOf(0), areas: { grammar: 0, vocabulary: 0, context: 0, fluency: 0 },
        issues: [{ kind: '응답', tag: '무응.', w: 0, msg: '답변이 없습니다. 한 문장이라도 말해 보세요.', fix: '' }],
        corrected: '', model: '', upgrade: '', empty: true, korean: false, offTopic: false, words: 0, level: level };
    }
    var norm = jaNorm(raw);
    var n = norm.length;
    var korean = /[가-힣]/.test(raw);
    var hasJa = JA_CHAR.test(norm);
    var keys = (opt.keys && opt.keys.length) ? opt.keys : null;
    var hits = 0, matched = [];
    if (keys) keys.forEach(function (k) {
      var kk = jaNorm(k);
      if (kk && norm.indexOf(kk) >= 0) { hits++; matched.push(k); }
    });
    var target = opt.model ? jaNorm(opt.model) : '';
    var sim = target ? Math.round(jaDice(norm, target) * 100) : null;
    var corrected = raw;
    var score, offTopic = false;

    if (korean) issues.push({ kind: '언어', tag: '한국어', w: 40, msg: '일본어로 말해 주세요. 지금은 한국어가 섞여 있어 실력을 측정할 수 없습니다.', fix: '' });
    if (!hasJa && !korean) issues.push({ kind: '언어', tag: '일본어 아님', w: 40, msg: '일본어 문장으로 말해 주세요.', fix: '' });

    if (target) {
      /* 쉐도잉 — 모델 문장과의 일치도(정확/부분 엄격 채점) */
      if (norm === target) score = 98;
      else if (sim >= 90) score = 88 + Math.round((sim - 90) * 1.0);      /* 90~98 */
      else if (sim >= 60) score = 60 + Math.round((sim - 60) * 0.72);     /* 60~82 */
      else score = Math.max(0, Math.round(sim * 0.95));                  /* 0~57 */
      corrected = norm === target ? (raw.replace(/\s+([。、！？])/g, '$1').replace(/[。、]$/, '') + '。') : String(opt.model).trim();
      if (sim < 100 && norm !== target) {
        var miss = [];
        if (target && sim < 90) {
          /* 빠진 부분 안내: 모델의 2-gram 중 말하지 않은 것 1~3개 */
          for (var i = 0; i < target.length - 1 && miss.length < 3; i++) {
            var g = target.substr(i, 2);
            if (!JA_STOP[g] && norm.indexOf(g) < 0) miss.push(g);
          }
        }
        issues.push({ kind: '일치도', tag: '쉐도잉 일치', w: Math.max(2, 100 - sim), msg: '원문과 일치도 ' + sim + '% — ' + (miss.length ? '빠진 소리: ' + miss.join(' / ') + '. ' : '') + '교정 문장을 듣고 그대로 한 번 더 따라 말해 보세요.', fix: '' });
      }
    } else {
      /* 롤플레잉 — 핵심 단어 충족도 + 길이 */
      var ratio = keys ? (hits / Math.min(3, keys.length)) : 1;
      score = 46 + Math.round(Math.min(1, ratio) * 44) + Math.min(8, Math.round(n / 3));
      if (keys && !hits) { offTopic = true; issues.push({ kind: '문맥', tag: '질문 의도', w: 24, msg: '질문이 묻는 내용과 다른 이야기입니다' + (opt.intent ? ' (“' + String(opt.intent).slice(0, 40) + '…”)' : '') + '. 질문의 핵심 단어를 넣어 다시 답해 보세요.', fix: '' }); }
      else if (keys && hits < keys.length) issues.push({ kind: '문맥', tag: '표현 일부 누락', w: 8, msg: '핵심 표현 중 ' + (keys.length - hits) + '개가 빠졌습니다: ' + keys.filter(function (k) { return norm.indexOf(jaNorm(k)) < 0; }).join(', '), fix: '' });
      corrected = String(opt.model || raw).trim();
    }
    if (n < minC) issues.push({ kind: '유창성', tag: '문장 길이', w: 14, msg: '조금 더 길게 말해야 실력이 드러납니다. 목표 ' + minC + '글자 이상 — 이유나 구체적인 정보를 붙여 보세요.', fix: '' });

    var grammar = clamp(Math.round((sim != null ? sim : score) ), 0, 100);
    var context = keys ? clamp(Math.round(45 + (hits / Math.min(3, keys.length)) * 55), 0, 100) : 70;
    var fluency = clamp(Math.round(n <= 2 ? 20 : n <= 5 ? 45 : n <= 9 ? 62 : n <= 14 ? 76 : n <= 22 ? 86 : 92), 0, 100);
    var vocabulary = clamp(Math.round((sim != null ? sim : (55 + Math.min(30, n * 2))) ), 0, 100);

    if (!hasJa) score = 0;
    if (korean) score = Math.min(score, 32);
    if (n <= 2) score = Math.min(score, 24);
    else if (n <= 5) score = Math.min(score, 45);
    else if (n <= 8) score = Math.min(score, 62);
    if (n < minC) score = Math.min(score, 68);
    if (offTopic) score = Math.min(score, 48);
    if (keys && !hits && !target) score = Math.min(score, 48);
    score = clamp(score, 0, 98);
    corrected = corrected.replace(/\s+/g, ' ').replace(/\s+([。、！？])/g, '$1').trim();
    if (!/[。！？]$/.test(corrected)) corrected += '。';

    return {
      score: score, band: bandOf(score), raw: raw,
      areas: { grammar: grammar, vocabulary: vocabulary, context: context, fluency: fluency },
      issues: issues.sort(function (a, b) { return (b.w || 0) - (a.w || 0); }),
      corrected: corrected, model: '', upgrade: '', empty: false, korean: korean,
      offTopic: offTopic, hits: hits, matched: matched, words: n, level: level, gramErrors: 0, similarity: sim
    };
  }

  /* 롤플레잉·프리토킹·전화 채점 (기존 analyze 호환) */
  function analyze(text, sc, turn, ctx) {
    ctx = ctx || {};
    var ask = ctx.ask || null;
    var keys = ctx.keys || (ask && ask.k) || null;
    var ti = (typeof turn === 'number' && isFinite(turn)) ? turn : 0;
    var res = grade(text, {
      keys: keys, level: ctx.level || (sc && sc.level) || 'N4', minWords: ctx.minWords,
      mode: ctx.mode, intent: ask ? ask.ai : ''
    });
    var qa = (sc && sc.qa && sc.qa.length) ? sc.qa[ti % sc.qa.length] : null;
    var model = qa ? qa[1] : (sc && sc.patterns && sc.patterns[0] ? sc.patterns[0].ja : '');
    if (ask && ask.ai && sc && sc.qa && sc.qa.length) {
      var best = null, bestScore = 0;
      sc.qa.forEach(function (pair) {
        var s = jaDice(jaNorm(pair[0]), jaNorm(ask.ai));
        if (s > bestScore) { bestScore = s; best = pair; }
      });
      if (best && bestScore >= 0.45) model = best[1];
      else model = '';
    }
    res.model = model || '';
    res.upgrade = (sc && sc.patterns && sc.patterns.length) ? sc.patterns[ti % sc.patterns.length].ja : '';
    return res;
  }

  /* 레벨별 테스트 한 문항 채점 */
  function gradeLevelItem(item, text) {
    var res = grade(text, { keys: item.keys || null, level: item.level, minWords: item.minWords, mode: 'test', intent: item.prompt || item.q || '' });
    res.model = item.model || '';
    return res;
  }

  function isRelevant(text, turnObj) {
    if (!turnObj || !turnObj.k) return true;
    var t = (text || '').toLowerCase();
    for (var i = 0; i < turnObj.k.length; i++) if (t.indexOf(turnObj.k[i].toLowerCase()) >= 0) return true;
    return false;
  }

  function stars(score) {
    if (score >= 95) return 5;
    if (score >= 84) return 4;
    if (score >= 70) return 3;
    if (score >= 58) return 2;
    return 1;
  }

  /* ---------------- session bookkeeping ---------------- */
  function sessionDone(mode, sc, msgs) {
    S.sessions++; S.msgCount += (msgs || 0); S.xp += 25 + Math.min(25, (msgs || 0) * 2);
    S.creditsUsed = Math.min(S.creditsTotal, S.creditsUsed + 1);
    /* 오늘의 학습 순서 — 워딩/음성 롤플레잉은 2단계, 프리토킹은 3단계 완료로 기록 */
    if (mode === 'word' || mode === 'call' || mode === 'free') {
      if (!S.practice) S.practice = { word: null, call: null, free: null, phone: null };
      S.practice[mode] = dstr(today());
    }
    touch(); save();
  }

  /* 밤 9시 전화 테스트(pickle 통화 링크) 시작도 3단계 완료로 기록 */
  function markPhoneTest() {
    if (!S.practice) S.practice = { word: null, call: null, free: null, phone: null };
    S.practice.phone = dstr(today());
    save();
  }
  function practiceToday() {
    var t = dstr(today()), p = S.practice || {};
    return { word: p.word === t, call: p.call === t, free: p.free === t, phone: p.phone === t };
  }
  /* 변우석 가이드 3단계 — 실제 완료 상태(localStorage)에서 계산 */
  function guideSteps() {
    var p = practiceToday();
    var done = { test: S.completedTestDate === dstr(today()), booth: p.word || p.call, extend: p.free || p.phone };
    return GUIDE_STEPS.map(function (g) {
      return { id: g.id, n: g.n, emoji: g.emoji, title: g.title, short: g.short, sub: g.sub, done: !!done[g.id] };
    });
  }

  /* ============================================================
     레벨별 실력 테스트 (A1~C1) 결과 저장
     ============================================================ */
  function placement() { return S.placement || null; }
  function savePlacement(p) {
    var d = dstr(today());
    S.placement = {
      at: d, level: p.level, score: p.score, areas: p.areas, weak: p.weak || [],
      stages: p.stages || [], passed: p.passed || []
    };
    S.cefr = p.level;
    S.score = p.score;
    if (p.weak && p.weak.length) S.weak = p.weak.slice(0, 3).concat(S.weak.filter(function (x) { return p.weak.indexOf(x) < 0; })).slice(0, 3);
    var ex = null;
    S.tests.forEach(function (t) { if (t.d === d && t.tag === 'placement') ex = t; });
    if (ex) ex.score = p.score;
    else S.tests.push({ d: d, score: p.score, tag: 'placement' });
    S.completedTestDate = d;
    S.xp += 60;
    touch(); save();
    return S.placement;
  }

  /* ============================================================
     전체회의 (6인 스쿼드) — 안건·의견·A/B안·집중 포인트 생성
     실제 학습 데이터(레벨 테스트·테스트 점수·누적 문법 패턴)를 근거로 만든다.
     ============================================================ */
  /* 받침에 따라 조사를 고른다: josa('가정법','을','를') → '을' */
  function josa(word, withBatchim, without) {
    var s = String(word == null ? '' : word).trim();
    if (!s) return without;
    var ch = s.charCodeAt(s.length - 1);
    if (ch < 0xAC00 || ch > 0xD7A3) return without;
    return ((ch - 0xAC00) % 28) ? withBatchim : without;
  }
  function allHandsPlan() {
    var w = weekSummary();
    var pl = S.placement || null;
    var lv = pl ? pl.level : (S.cefr || 'B1');
    var sc = pl ? pl.score : (S.score || 0);
    var areas = pl ? pl.areas : {
      grammar: clamp((S.score || 60) - 6, 0, 100), vocabulary: clamp((S.score || 60) + 3, 0, 100),
      fluency: clamp((S.score || 60) + 1, 0, 100), context: clamp((S.score || 60) + 7, 0, 100)
    };
    var pats = (typeof TPAT !== 'undefined') ? TPAT.stats() : { patterns: 0, avg: 0, due: 0, today: 0, todayNew: 0 };
    var weakPats = (typeof TPAT !== 'undefined')
      ? TPAT.list().filter(function (x) { return x.n > 0; }).sort(function (a, b) { return a.mastery - b.mastery; }).slice(0, 2)
      : [];
    var weak = (pl && pl.weak && pl.weak.length) ? pl.weak.slice(0, 3) : (S.weak || []).slice(0, 3);
    if (!weak.length) weak = ['시제(과거형)', '전치사', '문장 길이'];
    /* 문장에 넣을 때는 괄호 설명을 덜어 낸다: “가정법 (선택 문항)” → “가정법” */
    var weakClean = weak.map(function (x) { return String(x).replace(/\s*\([^)]*\)/g, '').trim(); }).filter(Boolean);
    if (!weakClean.length) weakClean = ['시제'];
    var w0 = weakClean[0];
    var delta = w.delta >= 0 ? '+' + w.delta : String(w.delta);

    var options = [
      { id: 'A', emoji: '🧱', name: '기초 표현 다지기 — 짧은 문장·조사 2주 집중', short: '기초 표현 보강',
        desc: w0 + '·조사 교정을 매일 5문장 드릴로 돌리고, 역할극 답변마다 교정 문장을 한 번씩 다시 말합니다.',
        weights: { daily: 1.45, food: 1.35, shopping: 1.3 },
        focus: ['☕ 일상 회화', '🍽️ 식당·카페'],
        effect: '부스 추천이 일상·식당 중심으로 바뀌고, 피드백 카드에 조사 교정이 먼저 나옵니다.' },
      { id: 'B', emoji: '🎤', name: '듣고 따라 말하기 몰입 — 쉐도잉 스퍼트', short: '쉐도잉 몰입',
        desc: '카페·쇼핑·식당/약속 케이스와 영상 쉐도잉을 묶어, 〜でお願いします와 〜ことにしました를 상황 안에서 바로 연습합니다.',
        weights: { daily: 2.0, food: 1.7, shopping: 1.4 },
        focus: ['☕ 일상 회화', '🍽️ 식당·카페'],
        effect: '부스 추천이 일상·식당 중심으로 바뀝니다 (가중치 2.0).' }
    ];

    var opinions = [
      { id: 'analyst', line: '최근 6회 평균 ' + w.avg + '점, 상승폭 ' + delta + '점입니다. 4축은 문법 ' + areas.grammar + ' · 어휘 ' + areas.vocabulary + ' · 유창성 ' + areas.fluency + ' · 맥락 ' + areas.context + '. 감점은 주로 ' + w0 + '에서 나왔습니다.' },
      { id: 'tutor', line: '채점을 엄격하게 바꾼 뒤로 대충 답하면 50점 아래로 내려갑니다. 이제 실제 약점이 보여요. ' + (weakPats[0] ? '‘' + weakPats[0].label + '’ 숙달도 ' + weakPats[0].mastery + '%부터 잡겠습니다.' : '기본 요청 패턴부터 다시 잡겠습니다.') },
      { id: 'scenario', line: '카페·쇼핑·식당/약속 대본에 ‘' + w0 + '’' + josa(w0, '을', '를') + ' 넣어 다시 씁니다. 일상에서 세 번 반복하면 몸에 붙습니다.' },
      { id: 'phone', line: '밤 9시 통화 첫 3분은 축약 듣기 5문장으로 워밍업하고, 마지막에 같은 질문을 다시 물어 향상폭을 확인하겠습니다.' },
      { id: 'concierge', line: '오늘 순서는 ①레벨 테스트 ②카페 부스 ③저녁 리스닝 통화입니다. 아침은 15분씩만 잡아 뒀습니다.' },
      { id: 'principal', line: '결론은 두 갈래입니다. A안 ' + options[0].short + ', B안 ' + options[1].short + '. 고르시면 오늘 부스부터 바로 반영합니다.' }
    ];

    var focus3 = [
      w0 + ' 교정 문장 5개를 매일 소리 내어 말하기',
      '역할극 답변에 「〜ので」로 이유를 붙여 두 문장으로 답하기',
      '저녁 통화에서 오늘 배운 표현 1개 이상 쓰기'
    ];

    var agenda = [
      { k: '레벨 판정', v: lv + ' · 측정 ' + sc + '점' + (pl ? ' (' + pl.at + ')' : ' · 아직 레벨 테스트 전') },
      { k: '최근 6회 평균', v: w.avg + '점 · 상승폭 ' + delta + '점' },
      { k: '4축 진단', v: '문법 ' + areas.grammar + ' · 어휘 ' + areas.vocabulary + ' · 유창성 ' + areas.fluency + ' · 맥락 ' + areas.context },
      { k: '누적 문법 패턴', v: pats.patterns + '개 분석 · 평균 숙달 ' + pats.avg + '% · 복습 대상 ' + pats.due + '개' },
      { k: '취약 포인트', v: weak.join(' · ') },
      { k: '다음 일정', v: '매일 아침 패턴 · 영상 쉐도잉 30분 코스 · 저녁 9시 리스닝 통화' }
    ];

    var lines = [
      ['principal', '전원 모였습니다. 오늘 안건은 다미 대표님 판정 레벨 ' + lv + '와 4축 진단입니다.'],
      ['analyst', '평균 ' + w.avg + '점, 상승폭 ' + delta + '. 문법 ' + areas.grammar + ' · 어휘 ' + areas.vocabulary + ' · 유창성 ' + areas.fluency + ' · 맥락 ' + areas.context + '입니다.'],
      ['tutor', '엄격 채점으로 바뀌어서 대충 답하면 50점 아래로 내려갑니다. ' + w0 + '가 제일 자주 걸립니다.'],
      ['scenario', '카페·쇼핑·식당/약속 대본에 ‘' + w0 + '’' + josa(w0, '을', '를') + ' 넣어 다시 쓰겠습니다.'],
      ['phone', '밤 9시 통화 첫 3분은 축약 듣기로 워밍업하겠습니다.'],
      ['concierge', '오늘 순서는 레벨 테스트 → 카페 부스 → 저녁 통화. 15분씩만 잡았습니다.'],
      ['analyst', 'A안은 기초 표현 보강, B안은 쉐도잉 몰입으로 정리했습니다.'],
      ['tutor', 'A안이면 드릴 5문장, B안이면 쉐도잉 3편으로 진행합니다.'],
      ['principal', '정리했습니다. 두 안 모두 오늘 부스에 반영합니다. 선택은 다미 대표님이 하십니다.']
    ];

    return {
      at: dstr(today()), level: lv, score: sc, areas: areas, weak: weak, avg: w.avg, delta: w.delta,
      patterns: pats, agenda: agenda, opinions: opinions, options: options, focus: focus3, lines: lines,
      pick: (S.allHands && S.allHands.pick) ? S.allHands.pick : null
    };
  }

  function applyAllHands(pickId) {
    var ah = S.allHands; if (!ah) return null;
    var opt = null;
    (ah.options || []).forEach(function (o) { if (o.id === pickId) opt = o; });
    if (!opt) return null;
    S.weights = {};
    Object.keys(opt.weights).forEach(function (k) { S.weights[k] = opt.weights[k]; });
    var ver = bumpVersion(curVersion());
    S.curriculum.version = ver;
    S.curriculum.updatedAt = dstr(today());
    S.curriculum.applied = (S.curriculum.applied || []).concat([{ ver: ver, option: opt.id, name: opt.name, at: dstr(today()), reason: 'all-hands' }]);
    ah.pick = opt.id; ah.pickedAt = dstr(today()); ah.pickVer = ver;
    S.lastReaction = { text: '전체회의 결재 · ' + opt.short + ' (' + ver + ')', at: dstr(today()), by: '조인성 원장' };
    touch(); save();
    return { option: opt, ver: ver };
  }

  function allHandsText(p) {
    p = p || allHandsPlan();
    var st = staffMap();
    var L = [];
    L.push('🏛️ DAMI VIP JAPANESE — 전체회의 결과 리포트');
    L.push('다미 대표님 · ' + p.at + ' · 전담 스쿼드 6인');
    L.push('');
    L.push('[안건]');
    p.agenda.forEach(function (a) { L.push('· ' + a.k + ': ' + a.v); });
    L.push('');
    L.push('[팀원별 핵심 의견]');
    p.opinions.forEach(function (o) {
      var s = st[o.id] || {};
      L.push('· ' + (s.name || o.id) + ' ' + (s.role || '') + ': ' + o.line);
    });
    L.push('');
    L.push('[맞춤형 커리큘럼 A/B안]');
    p.options.forEach(function (o) { L.push(o.id + '안 · ' + o.name + ' — ' + o.desc); });
    L.push(p.pick ? ('→ 결재: ' + p.pick + '안') : '→ 결재 대기 (다미 대표님이 선택)');
    L.push('');
    L.push('[다음 집중 훈련 포인트]');
    p.focus.forEach(function (f, i) { L.push((i + 1) + '. ' + f); });
    L.push('');
    L.push('— DAMI VIP JAPANESE · 1호 VIP 다미 대표님 전용 오피스');
    return L.join('\n');
  }

  function levelTestText(p) {
    p = p || S.placement;
    if (!p) return '';
    var L = [];
    L.push('🧪 DAMI VIP JAPANESE — 데일리 레벨 테스트 결과 (10문제)');
    L.push('다미 대표님 · ' + p.at + ' · 판정 ' + p.level + ' (' + p.score + '점 / 100)');
    L.push('');
    L.push('[영역별 점수] 문법 ' + p.areas.grammar + ' · 어휘 ' + p.areas.vocabulary + ' · 유창성 ' + p.areas.fluency + ' · 맥락 ' + p.areas.context);
    L.push('');
    L.push('[10문제 결과]');
    (p.stages || []).forEach(function (s, i) {
      L.push('· Q' + (s.n || (i + 1)) + ' ' + (s.tag || s.level || '') + ' — ' + s.score + '점 · ' + (s.passed ? '정답' : '오답'));
    });
    L.push('');
    L.push('[취약 포인트] ' + ((p.weak && p.weak.length) ? p.weak.join(' · ') : '없음'));
    L.push('');
    L.push('— 최현욱 레벨·데이터 분석가');
    return L.join('\n');
  }

  /* ---------------- 🎬 영상 쉐도잉 시어터 저장소 ---------------- */
  function theaterState() { return S.theater; }
  function theaterSaved() { return S.theater.saved || []; }
  function theaterIsSaved(id) {
    var a = S.theater.saved || [];
    for (var i = 0; i < a.length; i++) if (a[i].id === id) return true;
    return false;
  }
  /* 저장 → 이미 있으면 해제. 반환: true(저장됨) / false(해제됨) */
  function theaterBookmark(b) {
    if (!b) return false;
    var id = String(b.id || '');
    var a = S.theater.saved || (S.theater.saved = []);
    for (var i = 0; i < a.length; i++) {
      if (a[i].id === id) { a.splice(i, 1); save(); return false; }
    }
    a.unshift({ id: id, videoId: b.videoId || '', videoTitle: b.videoTitle || '', ja: b.ja || '', ko: b.ko || '', t: b.t || 0, tip: b.tip || '', addedAt: dstr(today()) });
    if (a.length > 60) a.length = 60;
    save(); return true;
  }
  /* 오늘의 시어터 진행(단계 완료·누적 초) — 날짜가 바뀌면 새로 시작 */
  function theaterProgress(dateStr) {
    var d = dateStr || dstr(today());
    var p = S.theater.progress;
    if (!p || p.date !== d) {
      p = S.theater.progress = { date: d, steps: [false, false, false, false], sec: 0 };
    }
    if (!p.steps || p.steps.length !== 4) p.steps = [false, false, false, false];
    if (typeof p.sec !== 'number') p.sec = 0;
    return p;
  }
  function theaterSaveProgress(p) { S.theater.progress = p; save(); }

  function staffMap() {
    var m = {};
    if (typeof STAFF !== 'undefined') STAFF.forEach(function (s) { m[s.id] = s; });
    return m;
  }

  return {
    S: S, save: save, dstr: dstr, today: today, activeDate: activeDate, dateLabel: dateLabel,
    dayNo: dayNo, getBooths: getBooths, scenarioById: scenarioById, topFocus: topFocus, weightOf: weightOf,
    tripInfo: tripInfo,
    cefrOf: cefrOf, latestTest: latestTest, addTest: addTest, weekSummary: weekSummary,
    saveFeedback: saveFeedback, focusMeta: focusMeta, analyze: analyze, isRelevant: isRelevant,
    grade: grade, gradeLevelItem: gradeLevelItem, bandOf: bandOf, LEVEL_MIN_WORDS: LEVEL_MIN_WORDS,
    stars: stars, sessionDone: sessionDone, touch: touch,
    practiceToday: practiceToday, guideSteps: guideSteps, markPhoneTest: markPhoneTest,
    curVersion: curVersion, queueProposal: queueProposal, applyProposal: applyProposal, makeProposal: makeProposal,
    placement: placement, savePlacement: savePlacement, allHandsPlan: allHandsPlan, applyAllHands: applyAllHands,
    allHandsText: allHandsText, levelTestText: levelTestText,
    theaterState: theaterState, theaterSaved: theaterSaved, theaterIsSaved: theaterIsSaved,
    theaterBookmark: theaterBookmark, theaterProgress: theaterProgress, theaterSaveProgress: theaterSaveProgress
  };
})();
