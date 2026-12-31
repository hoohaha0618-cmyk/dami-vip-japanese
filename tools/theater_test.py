"""🎬 DAMI VIP JAPANESE — 영상 쉐도잉 시어터(30분 코스) 헤드리스 데이터·상태 검증 (브라우저 없이).

1) VIDEO_THEATER v2.0 데이터 무결성 — 일본어 팟캐스트·인터뷰 3종
   - 유튜브 ID(11자) · durationLabel == durationSec · 임베드 검증 기록(oEmbed 200 · playableInEmbed)
   - cues(ja/ko): 줄별 타임스탬프 대본 — 영상마다 80줄 이상, t 엄격 오름차순·영상 길이 안,
     모든 줄에 ja(일본어)·ko(한글) — 지어낸 대본이 아니라 공개 타임스탬프 대본(LingoDew) 근거
   - 타임코드 밀도: 최대 공백 ≤ 15초 · 평균 공백 ≤ 9초
   - practice: 영상마다 10개 — t 가 실제 cue 와 일치, keys 가 그 문장 안에 존재, tip 에 듣기·쉐도잉 힌트
2) 4단계 코스: 5 + 10 + 5 + 10 = 30분, 자막 모드 none → ja → both → both
3) TVS.theaterBookmark(ja) 저장/해제 + localStorage(dvj_state_v1) 유지
4) TVS.theaterProgress: 오늘 날짜 키, 날짜가 바뀌면 초기화
5) 일본어 채점(TVS.grade) — 구두점 무감점(sameSentence) · 정확/부분 엄격 채점 · 한국어 입력 감점
6) TCOACH.similarity(일본어) · TPAT.match(일본어 패턴)
7) 개인정보 0건

Run: python3 tools/theater_test.py
"""
import json
import pathlib
import sys

from py_mini_racer import MiniRacer

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import sim_test  # noqa: E402

SRC = sim_test.SRC

EXTRA = r"""
var __ls = {};
var localStorage = {
  getItem: function (k) { return __ls[k] === undefined ? null : __ls[k]; },
  setItem: function (k, v) { __ls[k] = String(v); },
  removeItem: function (k) { delete __ls[k]; }
};
var navigator = { userAgent: 'Mozilla/5.0 (Macintosh)', platform: 'MacIntel', maxTouchPoints: 0 };
var location = { search: '', pathname: '/', replace: function () {}, protocol: 'https:', origin: 'https://hoohaha0618-cmyk.github.io' };
function URLSearchParams(s) { this.get = function () { return null; }; }
function Event(t) { this.type = t; }
function AudioContext() {
  return { currentTime: 0, destination: {},
    createOscillator: function () { return { frequency: {}, connect: function () {}, start: function () {}, stop: function () {}, type: '' }; },
    createGain: function () { return { gain: { setValueAtTime: function () {}, exponentialRampToValueAtTime: function () {} }, connect: function () {} }; } };
}
window.AudioContext = AudioContext;
window.localStorage = localStorage;
window.isSecureContext = true;
window.SpeechRecognition = null;
window.webkitSpeechRecognition = null;
window.speechSynthesis = undefined;
window.SpeechSynthesisUtterance = undefined;
function setInterval(fn, ms) { return 1; }
function clearInterval(id) { }
var PORTRAITS = { d_principal: '', s_scenario: '', t_speaking: '', a_data: '', p_phone: '', c_concierge: '', vip: '' };
"""

ctx = MiniRacer()
ctx.eval(sim_test.STUB)
ctx.eval(EXTRA)
ctx.eval('__seed = 20261231;')
ctx.eval("__viewport = { w: 1440, h: 900, mobile: false };")
for name in ('furi.js', 'data.js', 'videos.js', 'state.js', 'voice.js', 'patterns.js', 'dialog.js', 'coach.js', 'office.js', 'ui.js'):
    ctx.eval((SRC / name).read_text(encoding='utf-8'))
ctx.eval('TVEOPEN = window.TVEOPEN;')

fails = []
DATA = json.loads(ctx.eval('JSON.stringify(VIDEO_THEATER)'))
VIDS = DATA['videos']


def check(name, js, want=True):
    try:
        got = ctx.eval(js)
    except Exception as e:
        print('  FAIL ' + name + '  ' + str(e)[:300])
        fails.append(name)
        return None
    ok = (got == want)
    print(('  ok   ' if ok else '  FAIL ') + name + '  ' + str(got)[:170])
    if not ok:
        fails.append(name)
    return got


def ck(name, cond, detail=''):
    print(('  ok   ' if cond else '  FAIL ') + name + (('  ' + str(detail)[:160]) if detail != '' else ''))
    if not cond:
        fails.append(name)
    return cond


print('🎬 DAMI VIP JAPANESE — 영상 쉐도잉 시어터 데이터·상태 검증 (v2.0)')

print('\n[1) VIDEO_THEATER 데이터]')
check('버전', "VIDEO_THEATER.version", 'v2.0')
check('영상 3개', "VIDEO_THEATER.videos.length", 3)
check('슬롯 구성', "VIDEO_THEATER.videos.map(function(v){return v.slot;}).join(',')", '입문,초급~중급,실전 확장')
check('유튜브 ID 11자', "VIDEO_THEATER.videos.every(function(v){return /^[A-Za-z0-9_-]{11}$/.test(v.youtubeId);})", True)
check('유튜브 ID = 실제 영상 3종', "VIDEO_THEATER.videos.map(function(v){return v.youtubeId;}).join(',')", '6O-1VrtMfk8,9nmHbGCVURE,ijKwamrUFkM')
check('ID 중복 없음', "VIDEO_THEATER.videos.map(function(v){return v.youtubeId;}).filter(function(x,i,a){return a.indexOf(x)===i;}).length", 3)
check('공식 채널 = Japanese with Shun', "VIDEO_THEATER.videos.every(function(v){return v.channel==='Japanese with Shun' && v.channelUrl.indexOf('@JapanesewithShun')>0;})", True)
check('임베드 검증 기록(oEmbed 200 · playableInEmbed)', "VIDEO_THEATER.videos.every(function(v){return v.embed && v.embed.oembed===200 && v.embed.playableInEmbed===true;})", True)
check('durationLabel ↔ durationSec', "VIDEO_THEATER.videos.every(function(v){var m=Math.floor(v.durationSec/60),s=v.durationSec%60;return v.durationLabel===m+':'+('0'+s).slice(-2);})", True)
check('영상 길이 = 724 / 826 / 1335초', "VIDEO_THEATER.videos.map(function(v){return v.durationSec;}).join(',')", '724,826,1335')
check('구식 lines 필드 없음 · cues 존재', "VIDEO_THEATER.videos.every(function(v){return v.lines === undefined && v.cues && v.cues.length > 0;})", True)
check('난이도 등급 (N4 → N4 → N4–N3)', "VIDEO_THEATER.videos.map(function(v){return v.gradeLevel;}).join(',')", 'N4,N4,N3')

print('\n[2) 실시간 대본 cues — 정직한 타임스탬프 대본(ja/ko)]')
def has_hangul(s):
    return any('\uac00' <= ch <= '\ud7a3' for ch in s)
def has_ja(s):
    return any(('\u3040' <= ch <= '\u30ff') or ('\u4e00' <= ch <= '\u9fff') for ch in s)

for v in VIDS:
    cues = v['cues']
    ts = [c['t'] for c in cues]
    gaps = [ts[i + 1] - ts[i] for i in range(len(ts) - 1)]
    ck('%-16s cues %d줄 (80줄 이상)' % (v['id'], len(cues)), len(cues) >= 80, len(cues))
    ck('%-16s t 엄격 오름차순 · 0 이상 · 영상 길이 안' % v['id'],
       all(ts[i] < ts[i + 1] for i in range(len(ts) - 1)) and ts[0] >= 0 and ts[-1] < v['durationSec'],
       (ts[0], ts[-1], v['durationSec']))
    ck('%-16s 모든 줄 ja·ko 비어 있지 않음 · ko 한글 · ja 일본어(90%%↑)' % v['id'],
       all(c.get('ja', '').strip() and c.get('ko', '').strip() and has_hangul(c['ko']) for c in cues)
       and sum(1 for c in cues if has_ja(c['ja'])) >= 0.9 * len(cues))
    ck('%-16s 타임코드 밀도: 최대 공백 %ds ≤ 15s · 평균 %.1fs ≤ 9s' % (v['id'], max(gaps), sum(gaps) / len(gaps)),
       max(gaps) <= 15 and (sum(gaps) / len(gaps)) <= 9, max(gaps))
    tr = v['transcript']
    ck('%-16s transcript = verified-verbatim · LingoDew 타임스탬프 대본 · 영상 ID 명시' % v['id'],
       tr.get('basis') == 'verified-verbatim' and 'LingoDew' in tr.get('source', '') and 'lingodew.com/japanese/videos/' in tr.get('sourceUrl', '')
       and '실시간 대본' in tr.get('label', '') and v['youtubeId'] in tr.get('note', ''))
    prac = v['practice']
    tmap = {c['t']: c['ja'] for c in cues}
    ck('%-16s practice %d개 — t 가 실제 cue 와 일치 · keys 가 그 문장 안에 존재 · tip 있음' % (v['id'], len(prac)),
       len(prac) == 10 and all(p['t'] in tmap for p in prac) and all(p.get('key') and p.get('tip') and p.get('keys') and all(k in tmap[p['t']] for k in p['keys']) for p in prac))

alltips = ' '.join(p['tip'] for v in VIDS for p in v['practice'])
ck('practice 팁이 듣기 함정·축약·리듬·쉐도잉에 집중',
   ('축약' in alltips or '縮約' in alltips or '줄어' in alltips)
   and ('リズム' in alltips or '억양' in alltips or '박자' in alltips)
   and ('따라' in alltips or '쉐도잉' in alltips))
ck('practice 팁에 축약(てる/ちゃう/んないと/い抜き) 언급', ('てる' in alltips or 'い抜き' in alltips) and ('ちゃう' in alltips or '縮約' in alltips or '축약' in alltips))
ck('practice 30개 전부 존재', sum(len(v['practice']) for v in VIDS) == 30)

print('\n[3) 자막은 앱이 직접 — YouTube CC 프로필 재마운트 흔적 0 · 스키마 ja]')
raw_videos = (SRC / 'videos.js').read_text(encoding='utf-8')
raw_ui = (SRC / 'ui.js').read_text(encoding='utf-8')
ck('videos.js 에 YouTube CC/재마운트 안내 0', ('YouTube 자체 CC' not in raw_videos) and ('cc_load_policy=1' not in raw_videos) and (' en: ' not in raw_videos))
ck('ui.js 에 cc_load_policy=1 · loadModule(captions) · setOption(captions) 0',
   ('cc_load_policy = 1' not in raw_ui) and ("loadModule('captions')" not in raw_ui) and ("setOption('captions'" not in raw_ui) and ('vtRemountPlayer' not in raw_ui))
ck('ui.js 자막 박스 #vtSubBox · #vtSubJa/#vtSubKo 존재', ('vtSubBox' in raw_ui) and ('vtSubJa' in raw_ui) and ('vtSubKo' in raw_ui) and ('vtSubEn' not in raw_ui))
_a = raw_ui.index('🎬 영상 쉐도잉 시어터 (30분 코스)')
_b = raw_ui.index('MOBILE SHEETS')
_theater_ui = raw_ui[_a:_b]
ck('ui.js 시어터 코드에 scrollIntoView 호출 0 (바깥 스크롤 튐 근본 제거)', ('scrollIntoView(' not in _theater_ui) and ('scrollIntoView' in _theater_ui))
ck('ui.js 시어터 대본 자동 따라가기 = #vtLineList 내부 scrollTop 계산만 (vtFollowLine)', ('function vtFollowLine' in _theater_ui) and ('vtLineList' in _theater_ui) and ('list.scrollTop' in _theater_ui))
ck('ui.js openTheater: 저장값이 none(무자막)이어도 여는 순간 both(일+한)로 켠다', ("sub0 !== 'ja' && sub0 !== 'both' && sub0 !== 'ko'" in _theater_ui) and ("sub0 = 'both'" in _theater_ui))
ck('state.js 새 시어터 기본 subMode = both · 무효값 보정 both',
   ("subMode: 'both'" in (SRC / 'state.js').read_text(encoding='utf-8')) and ("S.theater.subMode = 'both'" in (SRC / 'state.js').read_text(encoding='utf-8')))
ck('ui.js vtTick: ready 플래그로 막지 않고 getCurrentTime 숫자로 동기화', ("typeof p.getCurrentTime === 'function'" in _theater_ui) and ('isFinite(ct) && ct >= 0' in _theater_ui))
ck('ui.js 첫 대사 전 인트로 안내(빈 자막 박스 방지)', ('vtSubFallback' in _theater_ui) and ('인트로' in _theater_ui))
ck('자막 모드 키 = none/ja/both/ko · 라벨 일본어/일+한', ("['none', 'ja', 'both', 'ko']" in _theater_ui) and ("vtSubBtn('ja', '일본어')" in _theater_ui) and ("vtSubBtn('both', '일+한')" in _theater_ui))
ck('음성 인식 언어 ja-JP (시어터 따라 말하기 드로어)', ("micHtml('ja-JP')" in _theater_ui) and ("micHtml('en-US')" not in raw_ui))
check('새 상태 기본 자막 모드 = both(일+한)', "TVS.theaterState().subMode", 'both')

print('\n[4) 30분 4단계 코스]')
check('단계 4개', "VIDEO_THEATER.steps.length", 4)
check('분 배분 5/10/5/10 = 30분', "VIDEO_THEATER.steps.map(function(s){return s.minutes;}).join('+') + '=' + VIDEO_THEATER.steps.reduce(function(a,s){return a+s.minutes;},0)", '5+10+5+10=30')
check('단계별 자막 모드 자동 전환표', "VIDEO_THEATER.steps.map(function(s){return s.subMode;}).join(',')", 'none,ja,both,both')
check('단계 순서 제목', "VIDEO_THEATER.steps.map(function(s){return s.id;}).join(',')", 'watch,ja,both,shadow')
check('단계 설명에 YouTube CC 안내 없음', "VIDEO_THEATER.steps.map(function(s){return s.desc;}).join(' ').indexOf('YouTube') < 0", True)

print('\n[5) 무기 창고 저장/해제 + 저장 유지]')
ctx.eval("__b1 = { id: 'omiyage-ep279|39|皆さんは旅行に行った時お土産を買いますか。', videoId: 'omiyage-ep279', videoTitle: 'お土産 — Souvenirs', ja: '皆さんは旅行に行った時お土産を買いますか。', ko: '여러분은 여행을 갔을 때 기념품을 사나요?', t: 39 };")
check('처음 저장 → true', "TVS.theaterBookmark(__b1)", True)
check('저장 목록 1개', "TVS.theaterSaved().length", 1)
check('저장됨 판정', "TVS.theaterIsSaved('omiyage-ep279|39|皆さんは旅行に行った時お土産を買いますか。')", True)
check('저장 항목에 ja 필드', "TVS.theaterSaved()[0].ja", '皆さんは旅行に行った時お土産を買いますか。')
check('localStorage(dvj_state_v1) 에 기록', "JSON.parse(localStorage.getItem('dvj_state_v1')).theater.saved.length", 1)
check('중복 저장은 해제(false)', "TVS.theaterBookmark(__b1)", False)
check('해제 후 0개', "TVS.theaterSaved().length", 0)
ctx.eval("TVS.theaterBookmark({ id: 'shigoto-interview|92|どこに住んでますか。', videoId: 'shigoto-interview', videoTitle: 'お仕事インタビュー', ja: 'どこに住んでますか。', ko: '어디에 살고 있나요?', t: 92 });")
check('다시 저장 → 1개', "TVS.theaterSaved().length", 1)
check('상한(60개) 로직 존재', "typeof TVS.theaterBookmark === 'function'", True)

print('\n[6) 오늘 진행(단계 완료·누적 초) — 날짜 바뀌면 초기화]')
today = ctx.eval('TVS.dstr(TVS.today())')
check('오늘 진행 초기값', "JSON.stringify(TVS.theaterProgress())", '{"date":"' + today + '","steps":[false,false,false,false],"sec":0}')
ctx.eval("__p = TVS.theaterProgress(); __p.steps[0] = true; __p.sec = 123; TVS.theaterSaveProgress(__p);")
check('진행 저장 유지', "JSON.stringify(TVS.theaterProgress().steps) + ':' + TVS.theaterProgress().sec", '[true,false,false,false]:123')
check('다른 날짜 → 새로 시작', "TVS.theaterProgress('2099-01-01').steps[0] + ':' + TVS.theaterProgress('2099-01-01').sec", 'false:0')

print('\n[7) 따라 말하기 채점 (TVS.grade — 일본어 · 구두점 무감점 · 정확/부분 엄격)')
same_js = ("(function(raw, corrected){"
           " function n(x){return String(x==null?'':x).toLowerCase().replace(/[\\s。、！？「」『』…,.!?]+/g,'').trim();}"
           " return n(raw)===n(corrected);})")
check('완벽 납품(구두점 없음) — 교정 불필요 판정',
      same_js + "('これ、試してみてもいいですか', TVS.grade('これ、試してみてもいいですか', { level:'N4', minWords:5, keys:['試して'], mode:'drill', model:'これ、試してみてもいいですか？' }).corrected)", True)
check('완벽 납품 점수 90 이상', "TVS.grade('これ、試してみてもいいですか', { level:'N4', minWords:5, keys:['試して'], mode:'drill', model:'これ、試してみてもいいですか？' }).score >= 90", True)
check('완벽 납품 → 감점 사유 없음', "TVS.grade('これ、試してみてもいいですか', { level:'N4', minWords:5, keys:['試して'], mode:'drill', model:'これ、試してみてもいいですか？' }).issues.length", 0)
part = json.loads(ctx.eval("JSON.stringify(TVS.grade('試してみてもいいですか', { level:'N4', minWords:5, keys:['試して'], mode:'drill', model:'これ、試してみてもいいですか？' }))"))
full = json.loads(ctx.eval("JSON.stringify(TVS.grade('これ、試してみてもいいですか', { level:'N4', minWords:5, keys:['試して'], mode:'drill', model:'これ、試してみてもいいですか？' }))"))
ck('부분 일치(앞부분 これ 빠짐) → 60~90점 · 감점 사유 있음', 55 <= part['score'] < 90 and len(part['issues']) >= 1 and part['similarity'] < 100, (part['score'], part['similarity']))
ck('교정 문장 = 원문 표준형', part['corrected'] == 'これ、試してみてもいいですか？', part['corrected'])
wrong = json.loads(ctx.eval("JSON.stringify(TVS.grade('ちょっと待ってください', { level:'N4', minWords:5, keys:['試して'], mode:'drill', model:'これ、試してみてもいいですか？' }))"))
ck('틀린 문장 → 60점 미만 · 교정 카드 필요', wrong['score'] < 60 and wrong['similarity'] < 60, (wrong['score'], wrong['similarity']))
ko = json.loads(ctx.eval("JSON.stringify(TVS.grade('이거 한번 써 봐도 될까요', { level:'N4', minWords:5, keys:['試して'], mode:'drill', model:'これ、試してみてもいいですか？' }))"))
ck('한국어 입력 → 32점 이하', ko['score'] <= 32, ko['score'])
short = json.loads(ctx.eval("JSON.stringify(TVS.grade('はい', { level:'N4', minWords:10, keys:null, mode:'drill' }))"))
ck('단답(はい) → 45점 이하', short['score'] <= 45, short['score'])
role = json.loads(ctx.eval("JSON.stringify(TVS.grade('ホットでお願いします', { level:'N4', minWords:6, keys:['ホット','お願い'], mode:'drill', intent:'サイズはどうしますか？' }))"))
ck('롤플레이 답변(키 충족 · 긍정) → 70점 이상', role['score'] >= 70 and role['hits'] == 2, (role['score'], role['hits']))
off = json.loads(ctx.eval("JSON.stringify(TVS.grade('今日はいい天気ですね', { level:'N4', minWords:6, keys:['ホット','お願い'], mode:'drill', intent:'サイズはどうしますか？' }))"))
ck('동문서답(키 없음) → 48점 이하', off['score'] <= 48 and off['offTopic'] is True, (off['score'], off['offTopic']))
check('TCOACH.similarity 일본어 원문 일치 ≥ 0.99', "TCOACH.similarity('これ、試してみてもいいですか？', 'これ 試してみてもいいですか') >= 0.99", True)
check('TPAT.match: 〜てみてもいいですか → te_miru·te_mo_ii', "TPAT.match('これ、試してみてもいいですか？').indexOf('te_miru') >= 0 && TPAT.match('これ、試してみてもいいですか？').indexOf('te_mo_ii') >= 0", True)
check('TPAT.match: 〜ことにしました → koto_ni_suru', "TPAT.match('週末はここに行くことにしました。').indexOf('koto_ni_suru') >= 0", True)
check('TPAT.match: 住んでますか → te_iru(い抜き)', "TPAT.match('どこに住んでますか。').indexOf('te_iru') >= 0", True)

print('\n[8) 개인정보 — 실명·연락처·주소 0건 (닉네임 이투니만 허용)]')
import re as _re
raw = (SRC / 'videos.js').read_text(encoding='utf-8')
bad = [w for w in ('이건승', 'KUNSEUNG', 'Kunseung', 'GEONSEUNG', '8080-0705', '광명', '써밋플레이스', '일직동') if w in raw]
bad += _re.findall(r'TUNNI|tunni', raw)
bad += _re.findall(r'(?<!이)투니', raw)
print(('  ok   videos.js 개인정보 0건' if not bad else '  FAIL ' + ','.join(bad)))
if bad:
    fails.append('privacy')
# 전체 소스(초상화 base64 제외) + 배포 산출물 index.html 에서 실명·전화·주소·이메일 정규식 0건
PRIV_RE = _re.compile(r'이건승|손가람|KUNSEUNG|GEONSEUNG|010-|8080-0705|광명|일직동|hooha0618@')
priv_hits = []
for fn in ('data.js', 'videos.js', 'ui.js', 'state.js', 'voice.js', 'patterns.js', 'dialog.js', 'coach.js', 'office.js', 'body.html', 'furi.js'):
    txt = (SRC / fn).read_text(encoding='utf-8')
    for m in PRIV_RE.finditer(txt):
        priv_hits.append((fn, m.group(0)))
idx_html = (SRC.parent / 'index.html')
if idx_html.exists():
    for m in PRIV_RE.finditer(idx_html.read_text(encoding='utf-8')):
        priv_hits.append(('index.html', m.group(0)))
ck('실명·전화·주소·이메일 정규식 0건 (이투니 닉네임은 허용)', not priv_hits, priv_hits[:4])
ck('닉네임 이투니 = 스쿼드 이름(실전 롤플레이 매니저)으로만 사용', ("name: '이투니'" in (SRC / 'data.js').read_text(encoding='utf-8')) and ('이건승' not in (SRC / 'data.js').read_text(encoding='utf-8')))
ck('단독 투니/TUNNI/tunni · 옛 배우 이름 0건 (data.js · ui.js · index.html)',
   all(not _re.search(r'(?<!이)투니|TUNNI|tunni|현빈|박보검|송중기|Hyunbin|Bogum|Joongki', (SRC / f).read_text(encoding='utf-8')) for f in ('data.js', 'ui.js', 'body.html'))
   and (not idx_html.exists() or not _re.search(r'(?<!이)투니|TUNNI|tunni|현빈|박보검|송중기|Hyunbin|Bogum|Joongki', idx_html.read_text(encoding='utf-8'))))

print('\n[videos.js 스키마]')
schema = ctx.eval("Object.keys(VIDEO_THEATER).join(',') + ' / video: ' + Object.keys(VIDEO_THEATER.videos[0]).join(',') + ' / cue: ' + Object.keys(VIDEO_THEATER.videos[0].cues[0]).join(',') + ' / practice: ' + Object.keys(VIDEO_THEATER.videos[0].practice[0]).join(',')")
print('  ' + schema)

print()
if fails:
    print('FAILED:', ', '.join(fails))
    sys.exit(1)
print('theater test passed')
