"""🎬 DAMI VIP JAPANESE — 영상 쉐도잉 시어터 v2.0 Playwright 브라우저 E2E + 스크린샷.

index.html 을 로컬 http 서버로 띄워 실제 Chromium 에서 확인한다.
  · 데스크톱 1280×800 / 모바일 390×844 (iPhone UA)
  · 시어터 진입 → 실제 YouTube iframe 임베드(IFrame API onReady)
  · ★ 영상당 플레이어 1번만 마운트: both → none → ja → ko → both → none → ja 연타에도
      mountCount·마운트 시퀀스·iframe 로드 0 (재로드 0 · 광고 0) · cc_load_policy=0 · cc_lang_pref 없음
  · 열자마자 기본 both(일+한) · 첫 대사 전 인트로 안내
  · 고정 높이 #vtSubBox (데스크톱 128px / 모바일 132px) · overflow hidden
  · ★ 바깥 스크롤 0px: 18개 대사를 연속으로 넘겨도 window.scrollY · #shBody.scrollTop · 문서 스크롤 0,
      scrollIntoView 호출 0 — 목록은 #vtLineList 내부 scrollTop 만 움직인다
  · ready=false 여도 getCurrentTime 숫자로 자막 동기화
  · 따라 말하기 드로어: data-mic=ja-JP · 채점 · 무기 창고 저장
  · 스크린샷 → <workspace>/screenshots/dami-vip-japanese/ (사본) 및 <workspace>/browser/

Run: PLAYWRIGHT_BROWSERS_PATH=/workspace/.pw-browsers \
     LD_LIBRARY_PATH=/workspace/tmp/sysroot/usr/lib/x86_64-linux-gnu:/workspace/tmp/sysroot/lib/x86_64-linux-gnu \
     python3 tools/theater_e2e.py
"""
import functools
import http.server
import re
import pathlib
import shutil
import sys
import threading

from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parent.parent
WORK = ROOT.parent
SHOT_BROWSER = WORK / 'browser'
SHOT_KEEP = WORK / 'screenshots' / 'dami-vip-japanese'
PORT = 8787
URL = 'http://localhost:%d/index.html' % PORT

fails = []
passes = []


def check(name, cond, detail=''):
    ok = bool(cond)
    print(('  ok   ' if ok else '  FAIL ') + name + ('  ' + str(detail)[:170] if detail != '' else ''))
    (passes if ok else fails).append(name)
    return ok


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a):
        pass


def serve():
    handler = functools.partial(Quiet, directory=str(ROOT))
    srv = http.server.ThreadingHTTPServer(('127.0.0.1', PORT), handler)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    return srv


def rt(page):
    return page.evaluate("(function(){var r=window.TVEOPEN&&window.TVEOPEN.theaterRuntime?window.TVEOPEN.theaterRuntime():null; return r?{ready:r.ready,mc:r.mountCount,seq:r.mountSeq,sub:r.subMode,ac:r.activeCue,ct:r.ct,vid:r.videoId,yid:r.youtubeId,cues:r.cueCount,err:r.err||null}:null})()")


def wait_ready(page, timeout=30000):
    try:
        page.wait_for_function("window.TVEOPEN && window.TVEOPEN.theaterRuntime && (function(){var r=window.TVEOPEN.theaterRuntime(); return !!(r && r.ready);})()", timeout=timeout)
        return True
    except Exception:
        return False


def frame_info(page):
    return page.evaluate("""(function(){
      var r = window.TVEOPEN.theaterRuntime();
      var fs = document.querySelectorAll('#vtPlayer iframe'); var f = fs[0];
      if (!f) return { noframe: true, n: fs.length };
      var u = new URL(f.src, location.href); var q = {}; u.searchParams.forEach(function(v,k){ q[k]=v; });
      if (!f.__vtMark) { f.__vtMark = 'f' + Math.random().toString(36).slice(2, 9); window.__vtIframeLoads = 0;
        f.addEventListener('load', function(){ window.__vtIframeLoads = (window.__vtIframeLoads||0) + 1; }); }
      return { mark: f.__vtMark, n: fs.length, vid: (u.pathname.split('/embed/')[1]||''),
               cc: q.cc_load_policy === undefined ? null : q.cc_load_policy,
               pref: q.cc_lang_pref === undefined ? null : q.cc_lang_pref,
               hl: q.hl === undefined ? null : q.hl, start: q.start === undefined ? null : q.start,
               loads: window.__vtIframeLoads || 0 };
    })()""")


def sub_state(page):
    return page.evaluate("""(function(){
      var box = document.getElementById('vtSubBox'); if (!box) return { nobox: true };
      var ja = document.getElementById('vtSubJa'), ko = document.getElementById('vtSubKo'), em = document.getElementById('vtSubEmpty');
      var vis = function(e){ return !!e && getComputedStyle(e).display !== 'none'; };
      var r = window.TVEOPEN.theaterRuntime();
      var cs = getComputedStyle(box);
      return { mode: r.subMode, boxSub: box.getAttribute('data-sub'), badge: document.getElementById('vtBadge').textContent,
               ja: ja.getAttribute('data-ja') || ja.textContent, jaHtml: ja.innerHTML, rubyN: ja.querySelectorAll('rt').length,
               ko: ko.getAttribute('data-ko') || ko.textContent, koHtml: ko.innerHTML, em: em ? em.textContent : null,
               jaVis: vis(ja), koVis: vis(ko), emVis: vis(em), time: document.getElementById('vtSubTime').textContent,
               ac: r.activeCue, mc: r.mountCount, intro: box.classList.contains('vtIntro'),
               boxH: Math.round(box.getBoundingClientRect().height), boxOverflow: cs.overflow,
               boxScroll: box.scrollHeight, boxClient: box.clientHeight, clipped: box.scrollHeight > box.clientHeight + 1,
               listScroll: (function(){ var l = document.getElementById('vtLineList'); return l ? Math.round(l.scrollTop) : -1; })() };
    })()""")


def scroll_state(page):
    return page.evaluate("""(function(){
      var sh = document.getElementById('shBody');
      var doc = document.scrollingElement || document.documentElement;
      var sheet = document.querySelector('#shModal .sheet') || document.querySelector('#shModal');
      return { win: window.scrollY || 0, doc: doc ? doc.scrollTop : 0, sh: sh ? Math.round(sh.scrollTop) : -1,
               sheet: sheet ? Math.round(sheet.scrollTop || 0) : -1, si: window.__si || 0 };
    })()""")


def install_spies(page):
    page.evaluate("""(function(){
      window.__si = 0;
      if (!window.__siHooked) { window.__siHooked = true;
        var orig = Element.prototype.scrollIntoView;
        Element.prototype.scrollIntoView = function(){ window.__si++; try { return orig.apply(this, arguments); } catch (e) { } };
      }
      window.__iframeLoads = 0;
    })()""")


def run_viewport(browser, name, w, h, mobile):
    print('\n================ %s (%d×%d) ================' % (name, w, h))
    ctx = browser.new_context(viewport={'width': w, 'height': h}, device_scale_factor=2,
                              is_mobile=mobile, has_touch=mobile,
                              user_agent=('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1' if mobile else None))
    page = ctx.new_page()
    errs = []
    page.on('pageerror', lambda e: errs.append(str(e)))
    page.goto(URL + '?reset=1', wait_until='load')
    page.wait_for_timeout(1200)
    install_spies(page)

    # ---- 메인 오피스 스크린샷 ----
    page.wait_for_timeout(1800)
    page.screenshot(path=str(SHOT_BROWSER / ('dvj-main-%s.png' % name)))
    check('%s 메인 오피스 렌더 · JS 오류 0' % name, page.evaluate("!!document.getElementById('boothList') && document.getElementById('boothList').innerHTML.length > 200") and not errs, errs[:2])

    # ---- 시어터 열기 ----
    page.evaluate("TVEOPEN.theater('omiyage-ep279')")
    ok_ready = wait_ready(page, 30000)
    page.wait_for_timeout(1200)
    check('%s 시어터 진입 · YouTube iframe onReady' % name, ok_ready, rt(page))
    if not ok_ready:
        page.wait_for_timeout(6000)
        print('   (지연) runtime =', rt(page))

    fi = frame_info(page)
    check('%s iframe 1개 · cc_load_policy=0 · cc_lang_pref 없음 · hl=ko · start 없음 · 영상 ID' % name,
          fi.get('n') == 1 and fi.get('cc') == '0' and fi.get('pref') is None and fi.get('hl') == 'ko' and fi.get('start') is None and fi.get('vid') == '6O-1VrtMfk8', fi)

    st = sub_state(page)
    check('%s 열자마자 기본 일+한(both) · JA/KO 둘 다 보임 · 무자막 안내 숨김' % name,
          st['mode'] == 'both' and st['boxSub'] == 'both' and st['jaVis'] and st['koVis'] and not st['emVis'], (st['mode'], st['jaVis'], st['koVis']))
    check('%s #vtSubBox 고정 높이 %dpx · overflow hidden' % (name, 132 if mobile else 128),
          abs(st['boxH'] - (132 if mobile else 128)) <= 1 and st['boxOverflow'] == 'hidden', (st['boxH'], st['boxOverflow']))
    check('%s 첫 대사 전 인트로 안내(빈 자막 박스 아님)' % name, st['intro'] and ('인트로' in st['ja']) and len(st['ko']) > 0, st['ja'][:30])
    # ---- 한자 후리가나(<ruby>) 기본 표시 확인 ----
    page.evaluate("window.__vtForceTime = %f; TVEOPEN.theaterTick();" % (cues_for_ruby := page.evaluate("VIDEO_THEATER.videos[0].cues[5].t + 0.4")))
    page.wait_for_timeout(250)
    rby = page.evaluate("""(function(){
      var ja=document.getElementById('vtSubJa'), c=VIDEO_THEATER.videos[0].cues[5];
      var rt=ja.querySelector('rt');
      var shown = rt ? getComputedStyle(rt).display !== 'none' : false;
      return { plain: ja.getAttribute('data-ja')===c.ja, rubyN: ja.querySelectorAll('rt').length,
               hasRt: !!rt, rtShown: shown, fontPx: rt ? parseFloat(getComputedStyle(rt).fontSize) : 0,
               jaPx: parseFloat(getComputedStyle(ja).fontSize), top: document.getElementById('furiBtn') ? document.getElementById('furiBtn').getAttribute('aria-pressed') : null };
    })()""")
    check('%s 한자 후리가나 기본 ON — #vtSubJa 에 <ruby>/<rt> %d개 · data-ja 는 원문 그대로' % (name, rby['rubyN']),
          rby['plain'] and rby['hasRt'] and rby['rubyN'] >= 1 and rby['rtShown'] and rby['top'] == 'true', rby)
    # 끄면 rt 숨김 · 다시 켜면 표시
    furl = page.evaluate("""(function(){
      var rt=document.getElementById('vtSubJa').querySelector('rt');
      document.getElementById('furiBtn').click();
      var off = document.documentElement.classList.contains('no-furi') && rt && getComputedStyle(rt).display === 'none';
      document.getElementById('furiBtn').click();
      var on = !document.documentElement.classList.contains('no-furi') && rt && getComputedStyle(rt).display !== 'none';
      return { off: !!off, on: !!on };
    })()""")
    check('%s 후리가나 あ 버튼 — 끄면 <rt> 숨김 · 다시 켜면 표시' % name, furl['off'] and furl['on'], furl)

    # ---- 자막 모드 연타: both → none → ja → ko → both → none → ja ----
    fi0 = frame_info(page)
    r0 = rt(page)
    seq = ['none', 'ja', 'ko', 'both', 'none', 'ja', 'both']
    cycle_ok = True
    detail = []
    for m in seq:
        s = page.evaluate("(function(m){ TVEOPEN.theaterSub(m); return (function(){ var r=TVEOPEN.theaterRuntime(); var box=document.getElementById('vtSubBox'); var vis=function(e){return !!e&&getComputedStyle(e).display!=='none';}; return {mc:r.mountCount, seq:r.mountSeq, sub:r.subMode, boxSub:box.getAttribute('data-sub'), ja:vis(document.getElementById('vtSubJa')), ko:vis(document.getElementById('vtSubKo')), em:vis(document.getElementById('vtSubEmpty'))}; })(); })('%s')" % m)
        wj = m in ('ja', 'both')
        wk = m in ('both', 'ko')
        we = m == 'none'
        if not (s['sub'] == m and s['boxSub'] == m and s['ja'] == wj and s['ko'] == wk and s['em'] == we and s['mc'] == r0['mc'] and s['seq'] == r0['seq']):
            cycle_ok = False
            detail.append((m, s))
    page.wait_for_timeout(500)
    fi1 = frame_info(page)
    r1 = rt(page)
    check('%s 자막 모드 7회 연타(both→none→ja→ko→both→none→ja→both) — mountCount 유지 · 재마운트 0' % name,
          cycle_ok and r1['mc'] == r0['mc'] == 1 and r1['seq'] == r0['seq'] == 1, detail[:1])
    check('%s 같은 iframe 노드 · load 이벤트 0회 · iframe 1개 · YouTube CC 호출 없음' % name,
          fi1.get('mark') == fi0.get('mark') and fi1.get('loads') == fi0.get('loads') == 0 and fi1.get('n') == 1, (fi0.get('mark'), fi1.get('mark'), fi1.get('loads')))

    # ---- 18개 대사 연속 이동: 자막 갱신 + 바깥 스크롤 0 + scrollIntoView 0 + 높이 고정 ----
    # (테스트 시계 window.__vtForceTime 으로 재생 시각을 한 대사씩 넘긴다 — 실제 브라우저 타이머·DOM·스크롤 경로 그대로)
    page.evaluate("TVEOPEN.theaterSub('both'); window.__si = 0;")
    page.wait_for_timeout(300)
    sc0 = scroll_state(page)
    cues = page.evaluate("VIDEO_THEATER.videos[0].cues.map(function(c){return {t:c.t, ja:c.ja, ko:c.ko};})")
    hs = set()
    mism = []
    adv = 0
    sc_mid = None
    clips = []
    ruby_missing = []
    for i in range(0, 18):
        t_for = cues[i]['t'] + 0.4
        page.evaluate("window.__vtForceTime = %f; TVEOPEN.theaterTick();" % t_for)
        page.wait_for_timeout(140)
        s = sub_state(page)
        hs.add(s['boxH'])
        if s['clipped']:
            clips.append((i, s['boxScroll'] - s['boxClient'], cues[i]['ja'][:24]))
        if re.search(r'[\u4e00-\u9fff]', cues[i]['ja']) and s['rubyN'] < 1:
            ruby_missing.append((i, cues[i]['ja'][:24]))
        if s['ac'] == i and s['ja'] == cues[i]['ja'] and s['ko'] == cues[i]['ko'] and s['jaVis'] and s['koVis']:
            adv += 1
        else:
            mism.append((i, s['ac'], s['ja'][:14], cues[i]['ja'][:14]))
        if i == 9:
            sc_mid = scroll_state(page)
    sc1 = scroll_state(page)
    lst = sub_state(page).get('listScroll', -1)
    check('%s 대사 18개 연속 이동 — 자막 JA/KO가 매번 그 대사와 일치 (%d/18)' % (name, adv), adv == 18 and not mism, mism[:2])
    check('%s 바깥 스크롤 0px — window.scrollY / 문서 / #shBody delta 0 %s' % (name, (sc0['sh'], sc_mid['sh'], sc1['sh'])),
          sc1['win'] == sc0['win'] and sc1['doc'] == sc0['doc'] and sc1['sh'] == sc0['sh'] and sc_mid['sh'] == sc0['sh'], (sc0, sc_mid, sc1))
    check('%s scrollIntoView 호출 0회' % name, sc1['si'] == 0 and sc0['si'] == 0, sc1['si'])
    check('%s 18번 넘겨도 #vtSubBox 높이 고정 (%s)' % (name, sorted(hs)), hs == {132 if mobile else 128}, hs)
    check('%s 18개 대사 모두 후리가나 표시(한자 있는 줄 전부 <ruby>)' % name, not ruby_missing, ruby_missing[:3])
    check('%s 18개 대사 #vtSubBox 넘침(잘림) 없음' % name, not clips, clips[:3])
    if mobile:
        check('%s 모바일: 목록 자체는 스크롤하지 않고(max-height:none) 바깥 스크롤도 0 유지' % name, lst == 0 and sc1['sh'] == sc0['sh'], (lst, sc1['sh']))
    else:
        check('%s 데스크톱: 대본 목록은 내부 scrollTop 만 이동 (vtLineList > 0)' % name, lst > 0, lst)

    # ---- ready=false 여도 getCurrentTime 숫자로 동기화 ----
    sync = page.evaluate("""(function(){
      TVEOPEN.theaterSetReady(false);
      var before = TVEOPEN.theaterRuntime().ac;
      TVEOPEN.theaterTick();
      var r = TVEOPEN.theaterRuntime();
      var res = { ready: r.ready, ac: r.activeCue, boxSub: document.getElementById('vtSubBox').getAttribute('data-sub') };
      TVEOPEN.theaterSetReady(true);
      return res;
    })()""")
    check('%s ready=false 여도 자막이 현재 대사로 동기화(박스 유지)' % name, sync['boxSub'] == 'both' and sync['ac'] >= 0 and sync['ready'] is False, sync)

    # ---- 따라 말하기 드로어 + ja-JP ----
    page.evaluate("window.__vtForceTime = %f; TVEOPEN.theaterTick();" % (cues[3]['t'] + 0.4))
    page.wait_for_timeout(300)
    page.evaluate("TVEOPEN.theaterShadow(3)")
    page.wait_for_timeout(400)
    mic = page.evaluate("(function(){ var d=document.getElementById('vtDrawer'); var m=d?d.querySelector('button.micBtn'):null; return { open: !!d && !!d.querySelector('#vtShadowInput'), mic: m?m.getAttribute('data-mic'):null, ja: (d.querySelector('.vtDrJa')||d.querySelector('.vtDrEn')||{textContent:''}).textContent.slice(0,20) }; })()")
    check('%s 따라 말하기 드로어 열림 · 음성 인식 언어 data-mic=ja-JP' % name, mic['open'] and mic['mic'] == 'ja-JP', mic)
    cue3 = page.evaluate("VIDEO_THEATER.videos[0].cues[3].ja")
    gr = page.evaluate("""(function(ja){
      var inp=document.getElementById('vtShadowInput'); inp.value=ja.replace(/[。、]/g,'');
      var res=TVEOPEN.theaterGrade(3); var box=document.getElementById('vtShadowRes').innerHTML;
      return { score: res.score, issues: res.issues.length, corrected: res.corrected, sim: box.indexOf('원문과 일치도')>=0 };
    })""", cue3)
    check('%s 따라 말하기 채점 — 원문 그대로(구두점만 다름)면 98점 · 감점 0 · 교정 불필요' % name,
          gr['score'] == 98 and gr['issues'] == 0 and gr['sim'] and gr['corrected'].replace('。', '').replace('、', '') == cue3.replace('。', '').replace('、', ''), gr)
    gr2 = page.evaluate("""(function(){ var inp=document.getElementById('vtShadowInput'); inp.value='ちょっと待ってください'; var res=TVEOPEN.theaterGrade(3); var box=document.getElementById('vtShadowRes').innerHTML; return { score: res.score, issues: res.issues.length, corrected: res.corrected, card: box.indexOf('vtStrict')>=0 }; })()""")
    check('%s 틀린 문장이면 감점 + 교정 문장 제시' % name, gr2['score'] < 70 and gr2['issues'] >= 1 and gr2['corrected'] == cue3 and gr2['card'], gr2)
    save = page.evaluate("(function(){ var a=TVEOPEN.theaterSave(3); var n=TVS.theaterSaved().length; TVEOPEN.theaterSave(3); TVEOPEN.theaterCloseShadow(); return { a:a, n:n }; })()")
    check('%s 무기 창고 저장 → 1개 → 해제' % name, save['a'] is True and save['n'] == 1, save)

    # ---- 영상 전환 (사용자가 고를 때만 새 마운트) + 전체 3종 확인 ----
    page.evaluate("TVEOPEN.theaterSelect('taxi-ep280')")
    wait_ready(page, 25000)
    page.wait_for_timeout(800)
    r2 = rt(page)
    check('%s Taxi 선택 → mountCount 2 · youtubeId 9nmHbGCVURE · cues 109' % name, r2 and r2['mc'] == 2 and r2['yid'] == '9nmHbGCVURE' and r2['cues'] == 109, r2)
    page.evaluate("TVEOPEN.theaterSelect('shigoto-interview')")
    wait_ready(page, 25000)
    page.wait_for_timeout(800)
    r3 = rt(page)
    check('%s お仕事インタビュー 선택 → mountCount 3 · youtubeId ijKwamrUFkM · cues 197' % name, r3 and r3['mc'] == 3 and r3['yid'] == 'ijKwamrUFkM' and r3['cues'] == 197, r3)

    # ---- 전체 대본(3편 394줄) 넘침(잘림) 0 · 후리가나 누락 0 스윕 ----
    tot_n, tot_bad, tot_noruby = 0, [], []
    for vid in ('omiyage-ep279', 'taxi-ep280', 'shigoto-interview'):
        if page.evaluate("TVEOPEN.theaterRuntime().videoId") != vid:
            page.evaluate("TVEOPEN.theaterSelect('%s')" % vid)
            wait_ready(page, 25000)
            page.wait_for_timeout(500)
        page.evaluate("TVEOPEN.theaterSub('both')")
        sw = page.evaluate("""(function(){
          var v = null; var r = TVEOPEN.theaterRuntime();
          VIDEO_THEATER.videos.forEach(function(x){ if (x.id === r.videoId) v = x; });
          var bad = [], noRuby = [];
          window.__vtForceTime = v.cues[0].t + 0.4; TVEOPEN.theaterTick();
          for (var i = 0; i < v.cues.length; i++) {
            window.__vtForceTime = v.cues[i].t + 0.4; TVEOPEN.theaterTick();
            var box = document.getElementById('vtSubBox');
            var ja = document.getElementById('vtSubJa');
            if (box.scrollHeight > box.clientHeight + 1) bad.push([v.id, i, box.scrollHeight - box.clientHeight, v.cues[i].ja.slice(0, 20)]);
            if (/[\u4e00-\u9fff]/.test(v.cues[i].ja) && ja.querySelectorAll('rt').length < 1) noRuby.push([v.id, i, v.cues[i].ja.slice(0, 20)]);
          }
          return { n: v.cues.length, bad: bad.slice(0, 6), badN: bad.length, noRuby: noRuby.slice(0, 6), noRubyN: noRuby.length };
        })()""")
        tot_n += sw['n']; tot_bad += sw['bad']; tot_noruby += sw['noRuby']
    check('%s 전체 대본 %d줄 — #vtSubBox 잘림 0' % (name, tot_n), len(tot_bad) == 0, tot_bad[:4])
    check('%s 전체 대본 %d줄 — 한자 있는 줄 후리가나 누락 0' % (name, tot_n), len(tot_noruby) == 0, tot_noruby[:4])

    # ---- 시어터 스크린샷 (영상 + 일+한 자막 바 + 모드 버튼) ----
    page.evaluate("TVEOPEN.theaterSelect('omiyage-ep279')")
    wait_ready(page, 25000)
    page.wait_for_timeout(1000)
    page.evaluate("TVEOPEN.theaterSub('both'); window.__vtForceTime = %f; TVEOPEN.theaterTick();" % (cues[4]['t'] + 0.8))
    page.wait_for_timeout(1200)
    page.screenshot(path=str(SHOT_BROWSER / ('dvj-theater-%s.png' % name)))
    sfin = sub_state(page)
    check('%s 시어터 최종 상태: 일+한 자막 표시 · 고정 높이' % name, sfin['boxSub'] == 'both' and sfin['jaVis'] and sfin['koVis'] and abs(sfin['boxH'] - (132 if mobile else 128)) <= 1, (sfin['ja'][:20], sfin['ko'][:20], sfin['boxH']))

    # ---- 닫고 다시 열기 → 재마운트는 사용자 선택에 따른 것만 ----
    page.evaluate("TVEOPEN.room('lounge')")
    page.wait_for_timeout(500)
    page.evaluate("TVEOPEN.theater('omiyage-ep279')")
    wait_ready(page, 25000)
    page.wait_for_timeout(800)
    r4 = rt(page)
    check('%s 닫고 다시 열기 → 일+한(both) 로 열림 · 새 런타임에서 마운트 1번' % name, r4 and r4['sub'] == 'both' and r4['mc'] == 1 and r4['seq'] == 1 and r4['ready'], r4)

    check('%s 전체 페이지 JS 오류 0' % name, not errs, errs[:2])
    ctx.close()


def main():
    SHOT_BROWSER.mkdir(parents=True, exist_ok=True)
    srv = serve()
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(args=['--autoplay-policy=no-user-gesture-required'])
            run_viewport(browser, 'desktop', 1280, 800, False)
            run_viewport(browser, 'mobile', 390, 844, True)
            browser.close()
    finally:
        srv.shutdown()
    # keep copy outside browser/ (browser/ is cleaned after 48h)
    SHOT_KEEP.mkdir(parents=True, exist_ok=True)
    for f in SHOT_BROWSER.glob('dvj-*.png'):
        shutil.copy2(f, SHOT_KEEP / f.name)
    print('\n스크린샷:', sorted(str(x) for x in SHOT_KEEP.glob('dvj-*.png')))
    print('\n결과: %d 통과 · %d 실패' % (len(passes), len(fails)))
    if fails:
        print('FAILED:', ', '.join(fails))
        sys.exit(1)
    print('theater e2e passed')


if __name__ == '__main__':
    main()
