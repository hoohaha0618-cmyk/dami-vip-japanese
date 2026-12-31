/* ============================================================
   DAMI VIP JAPANESE — dynamic dialogue engine (일본어)
   같은 첫 질문이 반복되지 않도록 세션마다 변주를 짜고,
   사용자 답변(긍정/부정/질문/숫자/키워드)에 따라 후속 질문을 다르게 만듭니다.
   ============================================================ */
var TDLG = (function () {
  var VKEY = 'dvj_dlg_v1';
  var V = {};
  try { V = JSON.parse(localStorage.getItem(VKEY) || '{}') || {}; } catch (e) { V = {}; }
  function saveV() { try { localStorage.setItem(VKEY, JSON.stringify(V)); } catch (e) { } }

  function nextVariant(scId) { V[scId] = (V[scId] || 0) + 1; saveV(); return V[scId]; }
  function variantOf(scId) { return V[scId] || 0; }

  function hash(s) { var h = 2166136261; for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul ? Math.imul(h, 16777619) : (h * 16777619); } return Math.abs(h); }
  function rngOf(seed) {
    var a = seed >>> 0;
    return function () {
      a += 0x6D2B79F5;
      var t = a;
      t = Math.imul ? Math.imul(t ^ (t >>> 15), t | 1) : (t ^ (t >>> 15)) * (t | 1);
      t ^= t + (Math.imul ? Math.imul(t ^ (t >>> 7), t | 61) : (t ^ (t >>> 7)) * (t | 61));
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function shuffle(arr, rng) {
    var a = arr.slice();
    for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(rng() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  }

  var GROUP_GREET = {
    daily: 'いらっしゃいませ！今日はどうされますか？',
    food: 'いらっしゃいませ！ご注文はお決まりですか？',
    shopping: 'いらっしゃいませ！何かお探しですか？',
    listening: 'もしもし、聞こえますか？',
    cafe: 'いらっしゃいませ！ご注文はお決まりですか？',
    restaurant: 'いらっしゃいませ！何名様ですか？'
  };

  var ACK = {
    yes: ['いいですね。', 'はい、わかりました。', 'なるほど。', 'そうですか。'],
    no: ['大丈夫ですよ。', 'そうですか、残念です。', 'わかりました。'],
    question: ['いい質問ですね。', 'はい、説明しますね。', 'もちろんです。'],
    number: ['ありがとうございます、メモしました。', 'はい、わかりました。', 'なるほど、その数字ですね。'],
    thanks: ['どういたしまして。', 'こちらこそ。', 'いえいえ。'],
    ko: ['いいですね、日本語で言ってみましょう。', '日本語で、ゆっくり言ってみてください。'],
    other: ['なるほど。', 'そうですか。', 'はい。', 'わかりました。']
  };
  var WRAP = [
    '最後に一つだけ — ほかに聞きたいことはありますか？',
    '私からは以上です。もう一度確認したいことはありますか？',
    '最後の質問です：まだ気になることはありますか？',
    'はい、では一つだけ。今日は家に帰って、まず何をしますか？'
  ];
  var PROBES = [
    '「{w}」と言いましたね。もう少し詳しく教えてもらえますか？',
    '「{w}」はどうして大事なんですか？',
    '「{w}」について、もう一文で言ってみてください。',
    'おもしろいですね。「{w}」はどこで知りましたか？',
    '「{w}」がなかったら、どうしますか？',
    '「{w}」のこと、声に出してもう一回言ってもらえますか？'
  ];
  var FREE_EXTRA = [
    '今日はここまでで、一番楽しかったことは何ですか？',
    '今月楽しみにしていることを教えてください。',
    '自由な午後が一つあったら、何をして過ごしますか？',
    '最近、ちょっとうれしかったことは何ですか？',
    '長い一日のあと、どうやってリラックスしますか？',
    '朝と夜、どちらが好きですか？どうしてですか？',
    '今年、もっと上手になりたいことは何ですか？',
    '大切なことを教えてくれた人は、どんな人ですか？',
    '理想の週末はどんな感じですか？',
    '来年行ってみたい場所はありますか？どうしてですか？',
    '友達とよく何の話をしますか？',
    '去年と比べて、今年は何が変わりましたか？'
  ];
  var FREE_BY_GROUP = {
    daily: ['ふだんの朝、何をしますか？', '三十分自由な時間があったら、何をしますか？', '静かな夜はどう過ごすのが好きですか？'],
    food: ['毎週食べてもいい料理は何ですか？', '家で料理をしますか？何を作りますか？', '知らない街で、どうやってお店を選びますか？'],
    shopping: ['買い物するとき、何を一番気にしますか？', '最近買ってよかったものは何ですか？', 'お土産を選ぶとき、どんなことを考えますか？'],
    listening: ['今日は何をしましたか？', '今週はどうでしたか？', '最近、何を聞いて勉強していますか？']
  };

  function contentWord(text) {
    var s = String(text || '');
    var m = s.match(/[\u4e00-\u9fff\u30a1-\u30fa]{2,}/g);
    if (m && m.length) {
      var best = '';
      for (var i = 0; i < m.length; i++) if (m[i].length > best.length) best = m[i];
      return best;
    }
    var k = s.match(/[\u3041-\u3096]{2,}/g);
    return (k && k.length) ? k[0] : '';
  }

  function intent(text) {
    var t = String(text || '').trim();
    if (!t) return 'other';
    if (/[가-힣]/.test(t)) return 'ko';
    if (/ありがとう|どうも/.test(t)) return 'thanks';
    if (/[？?]\s*$/.test(t) || /(ですか|ますか|でしょうか)\s*[？?]?$/.test(t)) return 'question';
    if (/^(いいえ|いや|だめ|できません|ないです|ありません)/.test(t)) return 'no';
    if (/^(はい|うん|ええ|そうですね|大丈夫|もちろん|お願いします)/.test(t)) return 'yes';
    if (/\d|円|時|分|人|名|杯|個/.test(t)) return 'number';
    return 'other';
  }
  function ackFor(text, rng) {
    var k = intent(text);
    var arr = ACK[k] || ACK.other;
    var r = rng ? rng() : Math.random();
    return arr[Math.floor(r * arr.length) % arr.length];
  }
  function probeFor(text, rng) {
    var w = contentWord(text);
    if (!w) return null;
    var t = PROBES[Math.floor((rng ? rng() : Math.random()) * PROBES.length) % PROBES.length];
    return t.replace(/\{w\}/g, w);
  }

  /* ---------- 롤플레잉 경로 ---------- */
  function uniqByQ(arr) {
    var seen = {}, out = [];
    arr.forEach(function (x) {
      if (!x || !x.ai) return;
      var k = x.ai.replace(/\s+/g, '').trim();
      if (seen[k]) return;
      seen[k] = 1; out.push(x);
    });
    return out;
  }
  function buildPath(sc, variant) {
    var st = sc.script || [];
    var qa = sc.qa || [];
    var v = Math.abs(variant || 0);
    var rng = rngOf(hash(sc.id) + v * 7919);

    var openers = [];
    if (st[0]) openers.push({ ai: st[0].ai, ko: st[0].ko, kind: 'script' });
    if (qa[0]) openers.push({ ai: qa[0][0], ko: '', kind: 'qa' });
    if (GROUP_GREET[sc.group] || GROUP_GREET[sc.tag] || GROUP_GREET[sc.id]) {
      openers.push({ ai: (GROUP_GREET[sc.id] || GROUP_GREET[sc.group] || GROUP_GREET[sc.tag]), ko: '', kind: 'greet' });
    }
    openers = uniqByQ(openers);
    var path = [openers[v % openers.length]];

    var rest = [];
    for (var i = 1; i < st.length; i++) rest.push({ ai: st[i].ai, ko: st[i].ko, kind: 'script' });
    qa.forEach(function (q) { rest.push({ ai: q[0], ko: '', kind: 'qa' }); });
    rest = uniqByQ(rest).filter(function (x) { return x.ai !== path[0].ai; });

    var spine = rest.filter(function (x) { return x.kind === 'script'; });
    var extras = shuffle(rest.filter(function (x) { return x.kind !== 'script'; }), rng);

    var picked = [];
    if (v % 3 === 0 && extras.length) { picked.push(extras.shift()); }
    spine.forEach(function (x) { picked.push(x); });
    while (picked.length < 4 && extras.length) picked.push(extras.shift());
    if (picked.length > 4) picked = picked.slice(0, 4);
    if (v % 2 === 1 && extras.length) picked[picked.length - 1] = extras[0];

    return path.concat(picked).slice(0, 4);
  }

  function newSession(mode, sc, opts) {
    opts = opts || {};
    var variant = opts.variant != null ? opts.variant : nextVariant(sc.id);
    var rng = rngOf(hash(sc.id) + variant * 104729 + 17);
    var pool = null;
    if (mode === 'free') {
      pool = (sc.freeTalk || []).slice();
      var g = FREE_BY_GROUP[sc.group] || FREE_BY_GROUP[sc.tag] || [];
      pool = pool.concat(g, FREE_EXTRA);
      pool = shuffle(pool, rng);
    }
    return {
      mode: mode, sc: sc, variant: variant, rng: rng,
      turn: mode === 'free' ? 0 : 1,
      count: 0, probes: 0, usedProbe: false, wrapSent: false, done: false,
      path: mode === 'free' ? [] : buildPath(sc, variant),
      pool: pool || [], asked: {}, ids: [], scores: []
    };
  }

  function popStage(s) {
    if (s.turn >= s.path.length) return null;
    var st = s.path[s.turn];
    s.turn++;
    return st;
  }
  function popFree(s) {
    while (s.pool.length) {
      var q = s.pool.shift();
      if (!s.asked[q]) { s.asked[q] = 1; return q; }
    }
    return FREE_EXTRA[Math.floor(s.rng() * FREE_EXTRA.length) % FREE_EXTRA.length];
  }

  function respond(s, userText) {
    s.count++;
    var ack = ackFor(userText, s.rng);

    if (s.mode === 'free') {
      var useProbe = (s.count % 3 === 2) && !s.usedProbe;
      var probe = useProbe ? probeFor(userText, s.rng) : null;
      if (probe) { s.usedProbe = true; return { ai: ack + ' ' + probe, ko: '방금 하신 말에서 이어서 물어봤어요.', kind: 'probe', done: false }; }
      s.usedProbe = false;
      var q = popFree(s);
      return { ai: ack + ' ' + q, ko: '', kind: 'free', done: false };
    }

    var wantProbe = (s.count % 2 === 0) && !s.usedProbe && s.probes < 2 && s.turn >= 1 && s.turn < s.path.length + 1;
    if (wantProbe) {
      var p2 = probeFor(userText, s.rng);
      if (p2) { s.usedProbe = true; s.probes++; return { ai: ack + ' ' + p2, ko: '답변하신 내용에 대해 한 번 더 물어봤어요.', kind: 'probe', done: false }; }
    }
    s.usedProbe = false;
    var st = popStage(s);
    if (!st) {
      if (s.wrapSent) { s.done = true; return { ai: '', done: true }; }
      s.wrapSent = true;
      return { ai: ack + ' ' + WRAP[Math.floor(s.rng() * WRAP.length) % WRAP.length], ko: '마지막 질문입니다. 답하면 통화를 정리할게요.', kind: 'wrap', done: false };
    }
    return { ai: ack + ' ' + st.ai, ko: st.ko || '', kind: st.kind, done: false, stage: s.turn };
  }

  function closing(sc, avg) {
    if (avg >= 85) return 'とても自然でした。今日はしっかり聞き取れて、言えていましたよ。また次回。';
    if (avg >= 70) return 'おつかれさまでした。もう少し練習すれば、もっと楽になりますよ。また次回。';
    return 'おつかれさまでした。明日また同じ場面をやってみましょう。少しずつ上手になっていますよ。';
  }

  return {
    newSession: newSession, respond: respond, closing: closing,
    variantOf: variantOf, nextVariant: nextVariant, buildPath: buildPath,
    ackFor: ackFor, probeFor: probeFor, intent: intent, contentWord: contentWord
  };
})();
