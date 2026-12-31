#!/usr/bin/env python3
"""Generate src/furi.js — furigana (<ruby>) map + fallback dictionary for DAMI VIP JAPANESE.

- Every JS string literal in src/*.js that contains kanji is annotated at sentence level
  with janome (IPADIC) readings, so context-dependent readings (今日は→きょうは, 一人→ひとり,
  通ってる→とおってる …) are accurate.
- FURI_MAP[plain text] = HTML (escaped, with <ruby>漢字<rt>かんじ</rt></ruby>).
- FURI_DICT = word-level fallback (for composed / user-typed text) — surface → [pre, base, rt, post].
- Runtime helper (in this file): furiHtml(text) — returns escaped HTML with ruby.
  Plain `ja` fields stay untouched for grading / TTS (ja-JP).

Run: python3 tools/furi_gen.py   (after editing src/data.js · videos.js · patterns.js · dialog.js …)
"""
import json
import pathlib
import re
import sys

import esprima
from janome.tokenizer import Tokenizer

ROOT = pathlib.Path(__file__).resolve().parent.parent
SRC = ROOT / 'src'

KANJI = re.compile(r'[\u4e00-\u9fff々]')
RUN = re.compile(r'[\u3040-\u30ff\u4e00-\u9fff々ー]+')
KANA = re.compile(r'^[\u3040-\u309f\u30a0-\u30ff]+')

tok = Tokenizer()

# ---- reading overrides (context bugs in IPADIC / janome) --------------------
TOKEN_READ = {
    '日本': 'にほん',
    '日本人': 'にほんじん',
    '試着': 'しちゃく',
    '今': 'いま',
    '前': 'まえ',
    '次': 'つぎ',
    '行っ': 'いっ',
    '思': 'おも',
    '他': 'ほか',
    '歳': 'さい',
}
# phrase-conditioned fixes: (regex on the run, surface, reading)
PHRASE_READ = [
    (re.compile(r'通ってる'), '通っ', 'とおっ'),
]
# token-sequence merges: (tokens tuple) → (surface, reading)
SEQ_MERGE = [
    (('一', '人'), '一人', 'ひとり'),
    (('二', '人'), '二人', 'ふたり'),
    (('彫', '師'), '彫師', 'ほりし'),
    (('口語', '形'), '口語形', 'こうごけい'),
    (('二', '日'), '二日', 'ふつか'),
]
NUM_CH = set('一二三四五六七八九十百千万億')
COUNTER = set('歳名年日円回割人階時分週月本枚台匹個杯代語歩')


def kata2hira(s):
    out = []
    for ch in s:
        o = ord(ch)
        out.append(chr(o - 0x60) if 0x30a1 <= o <= 0x30f6 else ch)
    return ''.join(out)


def esc(s):
    return (str(s).replace('&', '&amp;').replace('<', '&lt;').replace('>', '&gt;')
            .replace('"', '&quot;').replace("'", '&#39;'))


def tokenize_run(run):
    """janome tokenize → list of [surface, reading_hira] with merges / overrides applied."""
    raw = []
    for t in tok.tokenize(run):
        surf = t.surface
        r = t.reading
        if r == '*':
            r = t.phonetic or ''
        raw.append([surf, kata2hira(r)])
    # phrase-conditioned overrides
    for pat, surf, read in PHRASE_READ:
        if pat.search(run):
            for x in raw:
                if x[0] == surf:
                    x[1] = read
    # token-level overrides
    for x in raw:
        if x[0] in TOKEN_READ:
            x[1] = TOKEN_READ[x[0]]
    # 年 before 前 reads ねん (10年前 → ねんまえ)
    for k in range(len(raw) - 1):
        if raw[k][0] == '年' and raw[k + 1][0] == '前':
            raw[k][1] = 'ねん'
    # sequence merges + numeral merges
    out = []
    i = 0
    n = len(raw)
    while i < n:
        merged = False
        for seq, surf, read in SEQ_MERGE:
            k = len(seq)
            if i + k <= n and tuple(raw[i + j][0] for j in range(k)) == seq:
                out.append([surf, read])
                i += k
                merged = True
                break
        if merged:
            continue
        s, r = raw[i]
        if s and all(ch in NUM_CH for ch in s):
            surf = s
            read = r
            j = i + 1
            while j < n and raw[j][0] and all(ch in NUM_CH for ch in raw[j][0]):
                surf += raw[j][0]
                read += raw[j][1]
                j += 1
            if j < n and len(raw[j][0]) == 1 and raw[j][0] in COUNTER:
                surf += raw[j][0]
                read += raw[j][1]
                j += 1
            out.append([surf, read])
            i = j
            continue
        out.append([s, r])
        i += 1
    return out


def split_ruby(surface, reading):
    """Split surface+reading into [pre(kana), base(kanji part), rt, post(kana)].
    Returns None when the surface has no kanji or the reading cannot be aligned."""
    if not KANJI.search(surface) or not reading:
        return None
    if reading == surface:
        return None
    # find first / last kanji position in surface
    idxs = [i for i, ch in enumerate(surface) if KANJI.match(ch)]
    a, b = idxs[0], idxs[-1] + 1
    pre, core, post = surface[:a], surface[a:b], surface[b:]
    rt = reading
    used_pre = ''
    if pre:
        if rt.startswith(pre):
            rt = rt[len(pre):]
            used_pre = pre
        else:
            core = pre + core  # cannot align → keep whole surface as base
            pre = ''
    used_post = ''
    if post:
        if rt.endswith(post) and len(rt) > len(post):
            rt = rt[:-len(post)]
            used_post = post
        else:
            core = core + post
            post = ''
    if not rt or rt == core:
        return None
    return [used_pre, core, rt, used_post]


def annotate(text):
    """Return escaped HTML of text with <ruby> over kanji runs."""
    out = []
    pos = 0
    for m in RUN.finditer(text):
        if m.start() > pos:
            out.append(esc(text[pos:m.start()]))
        run = m.group(0)
        for surf, read in tokenize_run(run):
            parts = split_ruby(surf, read)
            if parts:
                pre, base, rt, post = parts
                out.append(esc(pre) + '<ruby>' + esc(base) + '<rt>' + esc(rt) + '</rt></ruby>' + esc(post))
            else:
                out.append(esc(surf))
        pos = m.end()
    if pos < len(text):
        out.append(esc(text[pos:]))
    return ''.join(out)


def literal_strings(path):
    src = path.read_text(encoding='utf-8')
    tree = esprima.parseScript(src)
    out = []

    def walk(n):
        if isinstance(n, esprima.nodes.Node):
            if n.type == 'Literal' and isinstance(n.value, str):
                out.append(n.value)
            for k, v in n.__dict__.items():
                if k in ('type', 'loc', 'range'):
                    continue
                walk(v)
        elif isinstance(n, list):
            for x in n:
                walk(x)

    walk(tree)
    return out


def main():
    files = ['data.js', 'videos.js', 'patterns.js', 'dialog.js', 'state.js', 'coach.js', 'voice.js', 'office.js', 'ui.js']
    texts = []
    seen = set()
    for f in files:
        for s in literal_strings(SRC / f):
            if s not in seen and KANJI.search(s):
                seen.add(s)
                texts.append(s)
    FURI_MAP = {}
    for s in texts:
        h = annotate(s)
        if h != esc(s):
            FURI_MAP[s] = h

    # ---- fallback dictionary -------------------------------------------------
    # collect tokens from every run of every literal; keep unambiguous entries
    from collections import defaultdict
    readings = defaultdict(set)
    counts = defaultdict(int)
    for s in texts:
        for m in RUN.finditer(s):
            for surf, read in tokenize_run(m.group(0)):
                if not KANJI.search(surf):
                    continue
                parts = split_ruby(surf, read)
                if not parts:
                    continue
                readings[surf].add(tuple(parts))
                counts[surf] += 1
    FURI_DICT = {}
    for surf, rs in readings.items():
        if len(rs) == 1 and counts[surf] >= 1:
            FURI_DICT[surf] = list(next(iter(rs)))

    # ---- write src/furi.js ---------------------------------------------------
    js = []
    js.append('/* ============================================================')
    js.append('   DAMI VIP JAPANESE — 한자 후리가나(<ruby>) 데이터 · tools/furi_gen.py 자동 생성')
    js.append('   FURI_MAP : 문장(문자열 원문) → <ruby> HTML (문맥에 맞는 읽기)')
    js.append('   FURI_DICT: 단어 폴백 사전 (동적으로 조합된 문장·직접 입력용)')
    js.append('   furiHtml(text) : HTML 이스케이프 + 후리가나. 채점·TTS 용 원문(ja)은 건드리지 않는다.')
    js.append('   ============================================================ */')
    js.append('var FURI_MAP = ' + json.dumps(FURI_MAP, ensure_ascii=False, separators=(',', ':')) + ';')
    js.append('var FURI_DICT = ' + json.dumps(FURI_DICT, ensure_ascii=False, separators=(',', ':')) + ';')
    js.append(r"""
var FURI_IDX = null;
function furiEsc(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
    return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
  });
}
function furiRubyHtml(parts) {
  return furiEsc(parts[0]) + '<ruby>' + furiEsc(parts[1]) + '<rt>' + furiEsc(parts[2]) + '</rt></ruby>' + furiEsc(parts[3]);
}
function furiBuildIdx() {
  FURI_IDX = {};
  for (var k in FURI_DICT) {
    if (!Object.prototype.hasOwnProperty.call(FURI_DICT, k)) continue;
    var c = k.charAt(0);
    if (!FURI_IDX[c]) FURI_IDX[c] = [];
    FURI_IDX[c].push(k);
  }
  for (var c2 in FURI_IDX) FURI_IDX[c2].sort(function (a, b) { return b.length - a.length; });
}
function furiFallback(s) {
  if (!FURI_IDX) furiBuildIdx();
  if (!/[\u4e00-\u9fff々]/.test(s)) return furiEsc(s);
  var out = [], buf = '', i = 0, n = s.length;
  function flush() { if (buf) { out.push(furiEsc(buf)); buf = ''; } }
  while (i < n) {
    var list = FURI_IDX[s.charAt(i)];
    var hit = null;
    if (list) {
      for (var j = 0; j < list.length; j++) {
        var k = list[j];
        if (s.substr(i, k.length) === k) { hit = k; break; }
      }
    }
    if (hit) {
      flush();
      out.push(furiRubyHtml(FURI_DICT[hit]));
      i += hit.length;
    } else {
      buf += s.charAt(i);
      i++;
    }
  }
  flush();
  return out.join('');
}
function furiHtml(text) {
  var s = String(text == null ? '' : text);
  if (!s) return '';
  if (Object.prototype.hasOwnProperty.call(FURI_MAP, s)) return FURI_MAP[s];
  return furiFallback(s);
}
""")
    target = SRC / 'furi.js'
    target.write_text('\n'.join(js) + '\n', encoding='utf-8')
    print('wrote', target)
    print('FURI_MAP entries:', len(FURI_MAP), '· FURI_DICT entries:', len(FURI_DICT))
    print('size KB:', target.stat().st_size // 1024)


if __name__ == '__main__':
    main()
