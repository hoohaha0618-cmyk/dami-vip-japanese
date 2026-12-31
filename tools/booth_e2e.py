#!/usr/bin/env python3
"""🎙️ DAMI VIP JAPANESE — 부스 CORE PATTERN 써 보기 · Q/A · 프리토킹 E2E (Playwright, 모바일 390×844).

실제 Chromium(iPhone UA · 390×844 · 터치)에서 index.html 을 열어 확인한다.
  · 메인 → '부스' 탭 → 부스 1/2/3 열기 (진짜 탭 경로)
  · 섹션 머리 '핵심 패턴 N개' 의 N == CORE PATTERN 카드 수 (부스 1/2/3 모두)
  · CORE PATTERN 카드 / '+ 써 보기' 버튼이 보이고 눌린다 (활성 배경색 = 초록 버튼)
  · 카드를 누르면 워딩 롤플레잉 입력창(#chatInput)이 열리고, 값 = 후리가나 없는 일본어 원문,
    포커스 + prefillFlash 피드백, ➤ 전송 → 내 말풍선 · 튜터 응답 · 리캡 채점 점수까지 확인
  · 프리토킹 오프닝 · 추천 칩에 영어 잔여물(Hi! / What would / Well, I / in my case) 0건
  · 부스 Q/A 예시에 불일치(ご注文ですか → 試してみてもいいですか 등) 0건

Run: PLAYWRIGHT_BROWSERS_PATH=/workspace/.pw-browsers \
     LD_LIBRARY_PATH=/workspace/tmp/sysroot/usr/lib/x86_64-linux-gnu:/workspace/tmp/sysroot/lib/x86_64-linux-gnu \
     python3 tools/booth_e2e.py
"""
import functools
import http.server
import pathlib
import re
import sys
import threading

from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parent.parent
WORK = ROOT.parent
SHOT_BROWSER = WORK / 'browser'
SHOT_KEEP = WORK / 'screenshots' / 'dami-vip-japanese'
PORT = 8791
URL = 'http://localhost:%d/index.html' % PORT

fails = []
passes = []


def check(name, ok, detail=''):
    if ok:
        passes.append(name)
        print('  ok   %s' % name)
    else:
        fails.append(name)
        print('  FAIL %s  %s' % (name, str(detail)[:400]))


def serve():
    handler = functools.partial(http.server.SimpleHTTPRequestHandler, directory=str(ROOT))
    srv = http.server.ThreadingHTTPServer(('127.0.0.1', PORT), handler)
    srv.log_message = lambda *a, **k: None
    t = threading.Thread(target=srv.serve_forever, daemon=True)
    t.start()
    return srv


def sheet_state(page):
    return page.evaluate("""() => ({
      on: document.getElementById('sheetRoot').classList.contains('on'),
      title: (document.getElementById('shTitle') || {}).textContent || '',
      sub: (document.getElementById('shSub') || {}).textContent || '',
      kicker: (document.getElementById('shKicker') || {}).textContent || ''
    })""")


def open_booth_by_tab(page, booth_id):
    """메인(오피스) → 모바일 탭 '부스' → 부스 목록 시트 → 부스 카드 탭 (사람이 누르는 길)."""
    page.locator('#mobileTabs .mtab[data-tab="booths"]').click()
    page.wait_for_timeout(400)
    row = page.locator('#shBody [data-booth="%s"]' % booth_id).first
    row.scroll_into_view_if_needed()
    row.click()
    page.wait_for_timeout(450)
    return sheet_state(page)


def run(browser):
    ctx = browser.new_context(
        viewport={'width': 390, 'height': 844}, device_scale_factor=2,
        is_mobile=True, has_touch=True,
        user_agent='Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1')
    page = ctx.new_page()
    errs = []
    page.on('pageerror', lambda e: errs.append(str(e)))
    page.goto(URL + '?reset=1', wait_until='load')
    page.wait_for_timeout(1500)

    print('\n================ MOBILE 390x844 · BOOTH CORE PATTERN E2E ================')
    check('모바일 부팅 · JS 오류 0', not errs, errs[:2])

    # ---------- 0) 이름 교체 · 영어 잔여물 · 낡은 카페 문구 소스 검사 ----------
    src = (ROOT / 'index.html').read_text(encoding='utf-8')
    check('index.html: 정해인 / Haein 0건', ('정해인' not in src) and ('Haein' not in src))
    check('index.html: 최현욱 · Choi Hyunwook 존재', ('최현욱' in src) and ('Choi Hyunwook' in src))
    for bad in ('Hi! It’s just us', 'no script today', 'What would you like to talk about today',
                'Well, I usually', 'In my case', 'That’s a good question',
                '주소창의 마이크 아이콘', 'ご注文ですか', '試してみてもいいですか'):
        check('index.html 잔여물 0건: %s' % bad, bad not in src)
    check('마이크 안내(사파리 iOS) 문구 반영',
          'Safari 주소창 왼쪽 ≡(또는 설정→Safari→마이크)에서 허용해 주세요' in src)

    # ---------- 1) 부스 1/2/3 — 동적 개수 · 카드 클릭 · 입력창 prefill · 전송 · 채점 ----------
    for booth_id in ['booth1', 'booth2', 'booth3']:
        print('\n---- %s ----' % booth_id)
        st = open_booth_by_tab(page, booth_id)
        check('%s 부스 시트 열림' % booth_id, st['on'] and ('부스' in st['title']), st)

        info = page.evaluate("""(id) => {
          var b = TVS.getBooths().filter(function (x) { return x.booth.id === id; })[0];
          var sc = b.scenario;
          var cards = Array.from(document.querySelectorAll('#shBody .pat'));
          var heads = Array.from(document.querySelectorAll('#shBody .miniH')).map(function (h) { return h.textContent; });
          var says = Array.from(document.querySelectorAll('#shBody .pat .say'));
          var sayCss = says.length ? getComputedStyle(says[0]) : null;
          var qa = Array.from(document.querySelectorAll('#shBody .qa .row')).map(function (r) { return r.textContent; });
          return {
            ko: sc.ko, n: sc.patterns.length, pats: sc.patterns.map(function (p) { return p.ja; }),
            cards: cards.length,
            cardData: cards.map(function (c) { return c.getAttribute('data-pat'); }),
            head: heads.filter(function (t) { return t.indexOf('핵심 패턴') >= 0; })[0] || '',
            says: says.length,
            sayTag: says.length ? says[0].tagName : '',
            sayBg: sayCss ? sayCss.backgroundColor : '',
            sayCursor: sayCss ? sayCss.cursor : '',
            qa: qa
          };
        }""", booth_id)
        check('%s 섹션 머리 "핵심 패턴 %d개" == 카드 %d개' % (booth_id, info['n'], info['n']),
              info['cards'] == info['n'] and ('핵심 패턴 %d개' % info['n']) in info['head'], info['head'])
        check('%s CORE PATTERN 카드 data-pat == 패턴 원문' % booth_id,
              info['cardData'] == info['pats'], (info['cardData'], info['pats']))
        check('%s + 써 보기 버튼 %d개 · button 태그 · 활성 배경색' % (booth_id, info['n']),
              info['says'] == info['n'] and info['sayTag'] == 'BUTTON' and
              info['sayBg'] not in ('', 'rgba(0, 0, 0, 0)', 'transparent') and info['sayCursor'] == 'pointer',
              (info['says'], info['sayTag'], info['sayBg'], info['sayCursor']))
        badqa = [q for q in info['qa'] if ('ご注文ですか' in q or 'どちらがおすすめですか' in q)]
        check('%s Q/A 예시 불일치 0건' % booth_id, not badqa, badqa)

        if booth_id == 'booth1':
            page.screenshot(path=str(SHOT_KEEP / 'live-booth1-patterns-mobile.png'))

        # 카드 안 '+ 써 보기' 버튼을 실제로 탭
        first_say = page.locator('#shBody .pat .say').first
        first_say.scroll_into_view_if_needed()
        first_say.tap()
        page.wait_for_timeout(420)
        st2 = sheet_state(page)
        check('%s + 써 보기 탭 → 워딩 롤플레잉 채팅 열림' % booth_id,
              st2['on'] and ('워딩 롤플레잉' in st2['title']), st2)
        chat = page.evaluate("""() => {
          var i = document.getElementById('chatInput');
          if (!i) return null;
          var msgs = Array.from(document.querySelectorAll('#msgs .msg')).map(function (m) { return m.textContent; });
          return {
            value: i.value,
            focused: document.activeElement === i,
            flash: i.classList.contains('prefillFlash'),
            hasRuby: i.value.indexOf('<rt>') >= 0 || i.value.indexOf('<ruby>') >= 0,
            msgs: msgs
          };
        }""")
        check('%s 입력창에 후리가나 없는 일본어 원문 prefill' % booth_id,
              chat is not None and chat['value'] == info['pats'][0] and not chat['hasRuby'],
              (chat or {}).get('value'))
        check('%s 입력창 포커스 + prefillFlash 피드백' % booth_id,
              chat is not None and chat['focused'] and chat['flash'],
              (chat or {}).get('focused'))
        page.screenshot(path=str(SHOT_BROWSER / ('dvj-booth-%s-prefilled-mobile.png' % booth_id)))

        # ➤ 전송 → 내 말풍선 · 튜터 응답
        before = len(chat['msgs'])
        page.locator('#chatSend').tap()
        page.wait_for_timeout(1400)
        after = page.evaluate("""() => Array.from(document.querySelectorAll('#msgs .msg')).map(function (m) {
          return { me: m.classList.contains('me'), text: m.textContent };
        })""")
        check('%s 전송 → 내 말풍선에 방금 패턴 문장' % booth_id,
              any(m['me'] and info['pats'][0] in m['text'] for m in after) and len(after) >= before + 2,
              after[-3:])
        reply = after[-1]
        check('%s 전송 → 튜터 일본어 응답 도착' % booth_id,
              (not reply['me']) and len(reply['text'].strip()) > 4,
              reply['text'][:80])

        # 리캡 → 채점 점수 확인
        page.locator('#chatRecap').tap()
        page.wait_for_timeout(500)
        rc = page.evaluate("""() => {
          var sc = document.querySelector('#shBody .rcHero .sc');
          var turns = document.querySelectorAll('#shBody .rcTurn').length;
          return { score: sc ? parseInt((sc.textContent || '').replace(/[^0-9]/g, ''), 10) : null, turns: turns,
                   title: (document.getElementById('shTitle') || {}).textContent || '' };
        }""")
        check('%s 스피킹 리캡에 채점 점수 · 문장 1개' % booth_id,
              rc['turns'] >= 1 and rc['score'] is not None and rc['score'] > 0, rc)
        page.locator('#shClose').tap()
        page.wait_for_timeout(300)

    # ---------- 2) 프리토킹 — 오프닝 · 추천 칩 ----------
    print('\n---- 프리토킹 ----')
    page.evaluate("TVEOPEN.booth('booth1')")
    page.wait_for_timeout(400)
    page.locator('#shBody [data-mode="free"]').tap()
    page.wait_for_timeout(600)
    ft = page.evaluate("""() => {
      var first = document.querySelector('#msgs .msg .bub .en');
      var chips = Array.from(document.querySelectorAll('#chips .sug')).map(function (b) { return b.textContent; });
      return { first: first ? first.textContent : '', chips: chips };
    }""")
    has_ja = bool(re.search(r'[\u3040-\u30ff]', ft['first']))
    check('프리토킹 오프닝 = 일본어 · 영어 잔여물 0', has_ja and not re.search(r'[A-Za-z]{3,}', ft['first']), ft['first'][:120])
    check('프리토킹 추천 칩 = 일본어 3개 · 영어 잔여물 0',
          len(ft['chips']) == 3 and all(re.search(r'[\u3040-\u30ff]', c) for c in ft['chips']) and
          not any(re.search(r'[A-Za-z]{2,}', c) for c in ft['chips']), ft['chips'])
    page.screenshot(path=str(SHOT_KEEP / 'live-freetalk-mobile.png'))

    # ---------- 3) JS 오류 0 ----------
    check('전체 여정 JS pageerror 0', not errs, errs[:3])

    print('\nPASS %d · FAIL %d' % (len(passes), len(fails)))
    return len(fails) == 0


def main():
    SHOT_BROWSER.mkdir(parents=True, exist_ok=True)
    SHOT_KEEP.mkdir(parents=True, exist_ok=True)
    serve()
    with sync_playwright() as p:
        browser = p.chromium.launch(args=['--autoplay-policy=no-user-gesture-required'])
        ok = run(browser)
        browser.close()
    sys.exit(0 if ok else 1)


if __name__ == '__main__':
    main()
