/* ============================================================
   DAMI VIP JAPANESE — 日本語 문법 패턴 엔진
   말하거나 입력한 문장에서 핵심 문법 패턴을 뽑아 localStorage에 누적하고,
   반복 드릴로 숙달도를 올립니다. (서버 없음 · 이 기기에만 저장)
   ============================================================ */
var TPAT = (function () {
  var KEY = 'dvj_patterns_v1';

  /* id · tag · 화면에 보이는 틀(label) · 뜻(ko) · 판별식(re) · 한 줄 팁(tip) · 예문(ex) */
  var CATALOG = [
    { id: 'te_miru', tag: '시도', label: '〜てみる / 〜てみてもいいですか？', ko: '~해 보다 / ~해 봐도 될까요?', re: /てみ(て|る|た|ます|ても|たい)/,
      tip: '「〜てみる」= 한번 ~해 보다. 「〜てみてもいいですか？」는 「~해 봐도 될까요?」로 허락을 구할 때 씁니다. 「てみて」를 한 덩어리로.', ex: 'ちょっと使ってみてもいいですか？' },
    { id: 'koto_ni_suru', tag: '결정', label: '〜ことにしました / 〜ことにする', ko: '~하기로 했어요', re: /ことに(した|しました|します|して|する|し)/,
      tip: '「〜ことにする」= 스스로 정하다. 「〜ことになった」는 (상황이) ~하게 되었다. 「ことにした」처럼 「に」를 약하게.', ex: '来月から日本語を毎日勉強することにしました。' },
    { id: 'te_moraeru', tag: '요청', label: '〜てもらえますか？ / 〜ていただけますか？', ko: '~해 주실 수 있나요?', re: /てもらえ|ていただけ|てもらえない|てくださ/,
      tip: '「〜てもらえますか？」는 부드러운 부탁, 「〜ていただけますか？」는 더 공손. 「もらえますか」는 「もらえましか」처럼 ㄹ이 약해져요.', ex: 'もう少しゆっくり言ってもらえますか？' },
    { id: 'te_kudasai', tag: '요청', label: '〜てください', ko: '~해 주세요', re: /てください/,
      tip: '가장 기본 부탁. 「〜ないでください」= ~하지 말아 주세요.', ex: 'ここに名前を書いてください。' },
    { id: 'nai_de_kudasai', tag: '요청', label: '〜ないでください', ko: '~하지 말아 주세요', re: /ないでください|ないで下さい/,
      tip: '동사 ない형 + でください. 「心配しないでください」처럼 「ないで」를 한 덩어리로.', ex: '心配しないでください。' },
    { id: 'te_oku', tag: '준비', label: '〜ておく / 〜とく', ko: '~해 두다', re: /ておく|ておい|ておこう|とく[。、]|といて|とく$/,
      tip: '「〜ておく」는 회화에서 「〜とく」로 줄어요. 「買っておく」→「買っとく」. 귀로 잡아내는 연습을!', ex: '先に予約しておきますね。' },
    { id: 'te_shimau', tag: '완료', label: '〜てしまう / 〜ちゃう', ko: '~해 버리다', re: /てしま|ちゃっ|ちゃう|じゃっ|じゃう/,
      tip: '「〜てしまう」는 회화에서 「〜ちゃう」로 축약. 「忘れちゃった」= 「忘れてしまった」. 「ちゃ」를 들으면 「てしまう」!', ex: '鍵を忘れちゃった。' },
    { id: 'te_iru', tag: '상태', label: '〜ている / 〜てる', ko: '~하고 있어요', re: /ている|てる|ています|てます|でいる|でる|でいます|でます/,
      tip: '「〜ている」는 회화에서 「〜てる」로 「い」가 떨어져요(い抜き). 「住んでいます」→「住んでます」.', ex: '今、駅に向かってます。' },
    { id: 'ta_koto_ga_aru', tag: '경험', label: '〜たことがある', ko: '~해 본 적이 있다', re: /たことが(ある|あり|ない)/,
      tip: '경험을 말하는 틀. 「行ったことがある」= 가 본 적이 있다.', ex: '京都に行ったことがありますか？' },
    { id: 'hou_ga_ii', tag: '조언', label: '〜たほうがいい / 〜ないほうがいい', ko: '~하는 편이 좋아요', re: /たほうがいい|ないほうがいい/,
      tip: '「〜たほうがいい」는 조언. 「〜ないほうがいい」는 ~하지 않는 편이 좋다.', ex: '早く寝たほうがいいですよ。' },
    { id: 'nai_to_ikenai', tag: '의무', label: '〜ないといけない / 〜なきゃ', ko: '~해야 해요', re: /ないといけ|なきゃ|なくちゃ|ないと[。、]/,
      tip: '「〜ないといけない」는 회화에서 「〜なきゃ」로 줄어요. 「頑張らないと」→「頑張んないと」처럼 「ない」도 「んない」가 돼요.', ex: 'もう行かないと。' },
    { id: 'nakute_mo_ii', tag: '허가', label: '〜なくてもいい', ko: '~하지 않아도 돼요', re: /なくてもいい|なくていい|なくても大丈夫/,
      tip: '「〜なくてもいい」= ~하지 않아도 된다. 「払わなくてもいい」처럼 「なくても」를 한 호흡으로.', ex: 'チップは払わなくてもいいですよ。' },
    { id: 'te_mo_ii', tag: '허가', label: '〜てもいいですか？', ko: '~해도 될까요?', re: /てもいいですか|てもいい|ても大丈夫/,
      tip: '허락을 구할 때 가장 많이 쓰는 틀. 「〜てみてもいいですか？」= ~해 봐도 될까요?', ex: '写真を撮ってもいいですか？' },
    { id: 'you_ni_suru', tag: '습관', label: '〜ようにする', ko: '~하도록 하다', re: /ようにして|ようにする|ようになり/,
      tip: '「〜ようにする」는 노력·습관. 「買うようにしています」= 사도록 하고 있어요.', ex: '毎朝、水を飲むようにしています。' },
    { id: 'koto_ga_dekiru', tag: '가능', label: '〜ことができる', ko: '~할 수 있다', re: /ことができ|ことができる/,
      tip: '가능 표현. 회화에서는 동사 가능형(「行ける」「できる」)이 더 흔해요.', ex: '日本語で話すことができます。' },
    { id: 'tsumori', tag: '의지', label: '〜つもり', ko: '~할 생각이에요', re: /つもり/,
      tip: '「〜つもり」= 의도·계획. 「行くつもりです」= 갈 생각이에요.', ex: '来年また日本に行くつもりです。' },
    { id: 'to_omou', tag: '생각', label: '〜と思う / 〜と思って', ko: '~라고 생각해요', re: /と思(う|って|いま|った)/,
      tip: '「〜と思う」는 회화에서 「〜と思って」로 문장을 이어요. 「〜ようと思ってる」= ~하려고 생각 중.', ex: '南米に行こうと思ってるんです。' },
    { id: 'to_itte_ita', tag: '전문', label: '〜と言っていた / 〜って言ってた', ko: '~라고 했어요', re: /と言って|って言って|っていって/,
      tip: '인용의 「と」는 회화에서 「って」로. 「買ったと言っていました」→「買ったって言ってた」.', ex: '友達がいいと言っていました。' },
    { id: 'n_desu', tag: '설명', label: '〜んです / 〜のです', ko: '~인데요 / 설명·강조', re: /んです|のだ|のです/,
      tip: '이유·설명을 덧붙이는 「〜んです」. 「〜んですよ」는 부드러운 단정.', ex: '電車が遅れているんです。' },
    { id: 'kamo', tag: '추측', label: '〜かもしれない', ko: '~일지도 몰라요', re: /かもしれ/,
      tip: '「〜かもしれない」= ~일지도. 「かも」만 남기기도 해요.', ex: '少し高いかもしれません。' },
    { id: 'deshou', tag: '추측', label: '〜でしょう', ko: '~겠지요 / ~일 거예요', re: /でしょう/,
      tip: '「〜でしょう」는 확인·추측. 「でしょ？」는 동의를 구하는 말투.', ex: '明日は晴れるでしょう。' },
    { id: 'node', tag: '이유', label: '〜ので', ko: '~이니까 / ~해서', re: /ので/,
      tip: '「ので」는 이유를 부드럽게. 「から」보다 공손해요.', ex: '雨なので、タクシーで行きます。' },
    { id: 'te_kara', tag: '순서', label: '〜てから', ko: '~하고 나서', re: /てから/,
      tip: '「〜てから」= ~하고 나서. 「食べてから」처럼 「てから」를 이어서.', ex: '昼ごはんを食べてから出かけます。' },
    { id: 'nagara', tag: '동시', label: '〜ながら', ko: '~하면서', re: /ながら/,
      tip: '「〜ながら」= ~하면서. 「音楽を聞きながら」처럼 앞 동사를 「ます형」에서 「ます」를 뺀 형태로.', ex: '音楽を聞きながら勉強します。' },
    { id: 'te_kureru', tag: '수혜', label: '〜てくれる / 〜てあげる', ko: '~해 주다 / ~해 주다(내가)', re: /てくれる|てくれた|てあげる|てあげた/,
      tip: '「〜てくれる」= 남이 나에게 ~해 주다. 「買ってきてくれる」= 사다 주다.', ex: '友達がお土産を買ってきてくれました。' }
  ];
  var byId = {};
  CATALOG.forEach(function (c) { byId[c.id] = c; });

  function today() {
    var d = new Date();
    return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2);
  }
  function blank() { return { v: 2, items: {}, utt: 0, recent: [], days: {} }; }
  var D;
  try { D = JSON.parse(localStorage.getItem(KEY) || 'null') || blank(); } catch (e) { D = blank(); }
  if (!D || !D.items) D = blank();
  if (!D.recent) D.recent = [];
  if (!D.days) D.days = {};
  function save() { try { localStorage.setItem(KEY, JSON.stringify(D)); } catch (e) { } }
  save();

  function master(it) {
    var ok = it.ok || 0, fix = it.fix || 0, n = it.n || 0;
    if (!n) return 0;
    var acc = (ok + fix) ? ok / (ok + fix) : 1;
    var vol = Math.min(1, n / 6);
    var m = Math.round(70 * acc + 30 * vol);
    if (it.drillOk) m = Math.min(100, m + Math.min(8, it.drillOk));
    return Math.max(5, Math.min(100, m));
  }
  function item(id, custom) {
    var meta = byId[id];
    if (!D.items[id]) {
      D.items[id] = {
        id: id, n: 0, ok: 0, fix: 0, drillOk: 0, drillFix: 0,
        first: today(), last: null, examples: [],
        label: meta ? meta.label : (custom && custom.label) || id,
        ko: meta ? meta.ko : (custom && custom.ko) || '',
        tag: meta ? meta.tag : (custom && custom.tag) || '직접 등록'
      };
    }
    return D.items[id];
  }

  function normalize(t) { return String(t || '').replace(/[’‘]/g, "'").replace(/\s+/g, ' ').trim(); }

  function match(text) {
    var s = normalize(text).toLowerCase();
    if (!s) return [];
    /* 사용자가 직접 등록한 패턴도 함께 검사 */
    var pool = CATALOG.slice();
    Object.keys(D.items).forEach(function (id) {
      if (D.items[id].custom && D.items[id].re) {
        var re = null;
        try { re = new RegExp(D.items[id].re, 'i'); } catch (e) { re = null; }
        if (re) pool.push({ id: id, re: re, label: D.items[id].label, ko: D.items[id].ko, tag: '직접 등록' });
      }
    });
    var hit = [];
    pool.forEach(function (c) {
      if (!c.re) return;
      if (c.skipIf) {
        for (var i = 0; i < c.skipIf.length; i++) {
          var other = byId[c.skipIf[i]];
          if (other && other.re && other.re.test(s)) return;
        }
      }
      if (c.re.test(s) && hit.indexOf(c.id) < 0) hit.push(c.id);
      try { c.re.lastIndex = 0; } catch (e) { }
    });
    return hit;
  }

  /* ctx: {mode:'word'|'free'|'call'|'phone'|'test', sc, score, corrected} */
  function record(text, ctx) {
    ctx = ctx || {};
    var s = normalize(text);
    if (!s) return { ids: [], added: 0 };
    var ids = match(s);
    var korean = /[가-힣]/.test(s);
    if (!ids.length) {
      ids = ['misc'];
      if (!D.items.misc) {
        item('misc');
        D.items.misc.label = '자유 문장 (기타 표현)';
        D.items.misc.ko = '패턴에 묶이지 않은 자유 발화';
        D.items.misc.tag = '기타';
      }
    }
    var okFlag = (ctx.score == null) ? true : (ctx.score >= 78);
    var at = today();
    var added = 0;
    ids.forEach(function (id) {
      var it = item(id);
      var wasNew = !it.n;
      it.n++;
      if (okFlag) it.ok++; else it.fix++;
      it.last = at;
      it.examples.unshift({ t: s.slice(0, 140), at: at, mode: ctx.mode || '', ok: okFlag });
      if (it.examples.length > 5) it.examples.length = 5;
      if (wasNew) added++;
    });
    D.utt++;
    D.days[at] = D.days[at] || { n: 0, new: 0 };
    D.days[at].n++;
    D.days[at].new += added;
    D.recent.unshift({ t: s.slice(0, 160), at: at, ids: ids, mode: ctx.mode || '', sc: ctx.sc || '' });
    if (D.recent.length > 80) D.recent.length = 80;
    save();
    return { ids: ids, added: added, ok: okFlag, korean: korean };
  }

  function drill(id, ok, text) {
    var it = item(id);
    it.n++;
    if (ok) { it.ok++; it.drillOk = (it.drillOk || 0) + 1; } else { it.fix++; it.drillFix = (it.drillFix || 0) + 1; }
    it.last = today();
    if (text) {
      it.examples.unshift({ t: normalize(text).slice(0, 140), at: today(), mode: 'drill', ok: !!ok });
      if (it.examples.length > 5) it.examples.length = 5;
    }
    var d = D.days[today()] = D.days[today()] || { n: 0, new: 0 };
    d.drill = (d.drill || 0) + 1;
    save();
    return { mastery: master(it), item: it };
  }

  function addCustom(label, ko) {
    label = String(label || '').trim();
    if (!label) return null;
    var id = 'c_' + label.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '').slice(0, 24);
    if (!id || id === 'c_') id = 'c_' + new Date().getTime();
    var body = label.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/~/g, '[\\s\\S]{0,60}?');
    var re = '\\b' + body;
    if (!D.items[id]) {
      item(id);
      D.items[id].custom = 1;
      D.items[id].label = label;
      D.items[id].ko = ko || '';
      D.items[id].tag = '직접 등록';
    } else {
      D.items[id].label = label;
      if (ko) D.items[id].ko = ko;
    }
    D.items[id].re = re;
    save();
    return D.items[id];
  }
  function removeCustom(id) {
    if (!D.items[id] || !D.items[id].custom) return false;
    delete D.items[id]; save(); return true;
  }

  function list() {
    return Object.keys(D.items).filter(function (id) { return id !== 'misc'; }).map(function (id) {
      var it = D.items[id];
      return {
        id: id, label: it.label, ko: it.ko, tag: it.tag, n: it.n, ok: it.ok, fix: it.fix,
        last: it.last, examples: it.examples || [], custom: !!it.custom,
        mastery: master(it), due: !it.n || master(it) < 60
      };
    }).sort(function (a, b) { return a.mastery - b.mastery || b.n - a.n; });
  }
  /* 카타로그 전체 + 직접 등록 패턴 (기록이 없으면 n=0) */
  function listAll() {
    var seen = {}, out = [];
    CATALOG.forEach(function (c) {
      var it = D.items[c.id];
      seen[c.id] = 1;
      out.push({
        id: c.id, label: c.label, ko: c.ko, tag: c.tag, n: it ? it.n : 0, ok: it ? it.ok : 0,
        fix: it ? it.fix : 0, last: it ? it.last : null, examples: (it && it.examples) || [],
        custom: false, mastery: it ? master(it) : 0, due: !it || !it.n || master(it) < 60
      });
    });
    Object.keys(D.items).forEach(function (id) {
      if (seen[id] || id === 'misc') return;
      var it = D.items[id];
      out.push({
        id: id, label: it.label, ko: it.ko, tag: it.tag, n: it.n, ok: it.ok, fix: it.fix,
        last: it.last, examples: it.examples || [], custom: !!it.custom,
        mastery: master(it), due: !it.n || master(it) < 60
      });
    });
    return out;
  }
  function get(id) { return D.items[id] || null; }
  function meta(id) { return byId[id] || D.items[id] || null; }

  function stats() {
    var items = list();
    var used = items.filter(function (x) { return x.n > 0; });
    var avg = used.length ? Math.round(used.reduce(function (a, b) { return a + b.mastery; }, 0) / used.length) : 0;
    var d = D.days[today()] || { n: 0, new: 0, drill: 0 };
    var customs = items.filter(function (x) { return x.custom; }).length;
    return {
      patterns: used.length, total: CATALOG.length + customs, utterances: D.utt || 0, avg: avg,
      today: d.n || 0, todayNew: d.new || 0, todayDrill: d.drill || 0,
      strong: used.filter(function (x) { return x.mastery >= 75; }).length,
      due: used.filter(function (x) { return x.mastery < 60; }).length
    };
  }
  function recent(n) { return (D.recent || []).slice(0, n || 6); }
  function todayCount() { var d = D.days[today()]; return d ? (d.n || 0) : 0; }
  function reset() { D = blank(); save(); }

  /* 하나의 발화에서 뽑힌 패턴을 사람이 읽을 문장으로 */
  function describe(ids) {
    return (ids || []).map(function (id) { var m = byId[id] || D.items[id]; return m ? m.label : id; });
  }

  return {
    CATALOG: CATALOG, match: match, record: record, drill: drill,
    addCustom: addCustom, removeCustom: removeCustom,
    list: list, listAll: listAll, get: get, meta: meta, stats: stats, recent: recent,
    todayCount: todayCount, reset: reset, describe: describe, master: master
  };
})();
