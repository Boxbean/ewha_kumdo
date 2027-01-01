"""서울시검도회·경기도검도회 게시판의 새 대회 공지를 확인해 notices.json에 기록한다.

- 게시판마다 첫 페이지만 읽는다(월·금 2회 실행 기준이면 충분).
- 제목에 대회 관련 단어가 있는 글만 고른다.
- 처음 보는 글만 상세 페이지를 열어 게시일, 첨부파일 이름, 대회명·대회 날짜·장소를 적는다.
  대회 날짜와 장소는 본문이나 첨부한 한글(.hwp) 공문의 "대회명 / 일시 / 장소" 줄에서 읽는다.
  첨부파일은 읽기만 하고 저장하지 않는다. 연락처·계좌는 기록하지 않는다.
- --seed: 지금 있는 글을 "이미 본 글"로 기록한다(새 공지로 띄우지 않음).
  --seed=gyeonggi처럼 쓰면 그 게시판만 seed로 기록한다(게시판을 새로 추가할 때).
- --backfill: 이미 기록된 글 중 대회 날짜가 없는 글을 다시 읽어 채운다.

한글 공문을 읽으려면 olefile이 필요하다(pip install olefile). 없으면 본문만 읽는다.
사용: python scripts/schedule/check_notices.py [--seed] [--backfill]
결과: lib/schedule/notices.json (대회 일정 페이지의 '새로 등록된 대회')
"""
import datetime
import html
import http.cookiejar
import json
import os
import re
import sys
import time
import urllib.parse
import urllib.request

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
try:
    from hwp2txt import hwp_text
except ImportError:  # olefile이 없으면 첨부 공문은 건너뜀
    hwp_text = None

# 확인할 게시판. 둘 다 같은 게시판 프로그램(gnuboard)이라 같은 방법으로 읽는다.
# src는 notices.json 항목에 붙는 출처 값(예전 항목은 src가 없으면 seoul).
BOARDS = {
    # HTTPS 인증서가 다른 도메인 것이라 HTTP로 접속
    'seoul': {'base': 'http://www.seoulkumdo.org', 'table': 'seoulkumdo', 'shsubid': 6},
    # 경기도검도회 "행사 및 대회"
    'gyeonggi': {'base': 'http://www.kyungkum.org', 'table': 'kyungkum', 'shsubid': 4},
}
UA = 'Mozilla/5.0 (compatible; kumdo-schedule-checker)'
KEY = re.compile(r'대회|선수권|페스티벌|요강')
# 학생부 대회(초등·중고등·교육감배)는 도장 사람들이 나갈 수 없어 뺌
SKIP = re.compile(r'설문|논문|모집|단증|심사|대진표|만족도|결과|초등|중고등|교육감배')
OLE = b'\xd0\xcf\x11\xe0\xa1\xb1\x1a\xe1'
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
OUT = os.path.join(ROOT, 'lib', 'schedule', 'notices.json')
KST = datetime.timezone(datetime.timedelta(hours=9))
# 첨부파일 받기는 게시판 세션 쿠키가 있어야 됨
OPENER = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(http.cookiejar.CookieJar()))


def fetch(url, ref=None):
    h = {'User-Agent': UA}
    if ref:
        h['Referer'] = ref
    with OPENER.open(urllib.request.Request(url, headers=h), timeout=30) as r:
        return r.read()


def get(url):
    return fetch(url).decode('utf-8', 'replace')


def clean(s):
    return re.sub(r'\s+', ' ', html.unescape(re.sub(r'<[^>]+>', ' ', s))).strip()


def lines(s):
    """HTML을 줄 단위 글로 바꾼다(줄바꿈 유지)."""
    s = re.sub(r'<br\s*/?>|</p>|</div>|</li>|</tr>', '\n', s, flags=re.I)
    return '\n'.join(re.sub(r'[ \t ]+', ' ', x).strip() for x in html.unescape(re.sub(r'<[^>]+>', ' ', s)).split('\n'))


def field(text, label):
    m = re.search(label + r'\s*[:：]\s*([^\n]+)', text)
    if not m:
        return None
    # 한 줄에 다음 항목("2. 일 시 :")까지 붙어 있는 공문이 있어 거기서 자름
    v = re.split(r'\s+\d{1,2}\s*\.\s*[가-힣]', m.group(1))[0]
    v = re.sub(r'\(\s+', '(', re.sub(r'\s+\)', ')', v))
    return v.strip()[:80] or None


def parse_info(text):
    """공문/본문에서 대회명, 대회 날짜(시작·끝), 장소를 읽는다."""
    name = field(text, r'대\s*회\s*명(?:\s*칭)?')
    when = field(text, r'(?:일\s*시|일\s*정)')
    place = field(text, r'장\s*소')
    date = end = None
    if when:
        m = re.search(r'(20\d\d)\s*[.년]\s*(\d{1,2})\s*[.월]\s*(\d{1,2})', when)
        if m:
            y, mo, d = map(int, m.groups())
            try:
                date = datetime.date(y, mo, d).isoformat()
                # "~ 21일", "~17일", "~ 1. 24" 같은 끝날 (09:00 ~ 18:00 같은 시각은 무시)
                e = re.search(r'~\s*(?:(\d{1,2})\s*[.월]\s*)?(\d{1,2})(?!\s*[:시])(?!\d)', when[m.end():])
                if e:
                    emo, ed = int(e.group(1) or mo), int(e.group(2))
                    ey = y + 1 if emo < mo else y
                    cand = datetime.date(ey, emo, ed)
                    if 0 < (cand - datetime.date(y, mo, d)).days <= 7:
                        end = cand.isoformat()
            except ValueError:
                date = end = None
    if name:
        name = re.sub(r'(\d+)\s+회', r'\1회', re.sub(r'제\s+(\d)', r'제\1', name)).strip(' .,"“”')
    if place:
        place = re.split(r'\s*[(●※▶]', place)[0].strip(' .,') or None
    return {'name': name, 'date': date, 'end': end, 'place': place}


def post_url(src, wid):
    b = BOARDS[src]
    return f"{b['base']}/bbs/board.php?bo_table={b['table']}&wr_id={wid}"


def detail(src, wid):
    url = post_url(src, wid)
    p = get(url)
    title = None
    m = re.search(r'id="bo_v_title"[^>]*>([\s\S]*?)</h[12]>', p)
    if m:
        title = re.sub(r'\s*페이지 정보$', '', clean(m.group(1))).strip() or None
    posted = None
    m = re.search(r'(\d{2,4})-(\d{2})-(\d{2}) \d{2}:\d{2}', p)
    if m:
        y = m.group(1)
        posted = f"{'20' + y if len(y) == 2 else y}-{m.group(2)}-{m.group(3)}"
    else:  # 경기도검도회는 작성일만 "26-12-19"로 보여줌
        m = re.search(r'작성일</span>\s*<strong>(\d{2})-(\d{2})-(\d{2})</strong>', p)
        if m:
            posted = f'20{m.group(1)}-{m.group(2)}-{m.group(3)}'
    files, texts = [], []
    m = re.search(r'id="bo_v_con"[^>]*>([\s\S]*?)<div[^>]*id="bo_v_(?:share|act)', p) or re.search(r'id="bo_v_con"[^>]*>([\s\S]*?)</section>', p)
    if m:
        texts.append(lines(m.group(1)))
    for href, label in re.findall(r'href="([^"]*download\.php[^"]*)"[^>]*>([\s\S]*?)</a>', p):
        name = re.sub(r'\s*\([\d.,]+\s*[KMG]?B?\)$', '', clean(label))
        if not name:
            continue
        files.append(name)
        if hwp_text and re.search(r'\.hwp\b', name, re.I):
            try:
                data = fetch(urllib.parse.urljoin(url, html.unescape(href)), ref=url)
                if data[:8] == OLE:
                    texts.append(hwp_text(data))
            except Exception as e:  # 첨부를 못 읽어도 나머지는 기록
                print(f'첨부 읽기 실패 {wid} {name}: {e}')
            time.sleep(1)
    info = {'name': None, 'date': None, 'end': None, 'place': None}
    for t in texts:  # 본문 → 첨부 순서로, 비어 있는 칸만 채움
        for k, v in parse_info(t).items():
            info[k] = info[k] or v
    return title, posted, files, info


def main():
    seed_arg = next((a for a in sys.argv if a.startswith('--seed')), None)
    seed_srcs = set(seed_arg.split('=', 1)[1].split(',')) if seed_arg and '=' in seed_arg else (set(BOARDS) if seed_arg else set())
    backfill = '--backfill' in sys.argv
    today = datetime.datetime.now(KST).date().isoformat()
    try:
        with open(OUT, encoding='utf-8') as f:
            data = json.load(f)
    except FileNotFoundError:
        data = {'checked': None, 'items': []}
    for i in data['items']:
        i.setdefault('src', 'seoul')
    seen = {(i['src'], i['id']) for i in data['items']}
    filled = 0

    if backfill:
        for item in data['items']:
            if item.get('date'):
                continue
            try:
                _, _, _, info = detail(item['src'], item['id'])
                if any(info.values()):
                    filled += 1
                item.update(info)
                print(f"채움 {item['id']}: {info}")
            except Exception as e:
                print(f"채우기 실패 {item['id']}: {e}")
            time.sleep(1)

    new = []
    for src, b in BOARDS.items():
        posts = {}
        try:
            page = get(f"{b['base']}/bbs/board.php?bo_table={b['table']}&shsubid={b['shsubid']}")
        except Exception as e:  # 한 게시판이 안 열려도 다른 게시판은 확인
            print(f'게시판 읽기 실패 {src}: {e}')
            continue
        for m in re.finditer(r'<a[^>]+href="[^"]*wr_id=(\d+)[^"]*"[^>]*>([\s\S]*?)</a>', page):
            wid, title = int(m.group(1)), re.sub(r'\s*댓글\s*\d+개$', '', clean(m.group(2)))
            if title and wid not in posts:
                posts[wid] = title

        for wid, title in sorted(posts.items(), reverse=True):
            if (src, wid) in seen or not KEY.search(title) or SKIP.search(title):
                continue
            posted, files, info = None, [], {'name': None, 'date': None, 'end': None, 'place': None}
            try:
                t, posted, files, info = detail(src, wid)
                title = t or title
            except Exception as e:  # 상세 페이지가 실패해도 목록 정보로 기록
                print(f'상세 페이지 실패 {src} {wid}: {e}')
            new.append({'src': src, 'id': wid, 'title': title, 'posted': posted, 'files': files, **info, 'found': today, 'seed': src in seed_srcs})
            time.sleep(1)

    # 새 공지도, 새로 채운 날짜도 없으면 파일을 그대로 둠 → 워크플로가 커밋·재배포하지 않음
    # (checked 날짜는 화면에 쓰지 않으므로, 마지막으로 내용이 바뀐 날로 남아도 됨)
    if new or filled:
        # 게시판마다 글 번호 체계가 달라 게시일 → 글 번호 순으로 정렬
        data['items'] = sorted(new + data['items'], key=lambda i: (i.get('posted') or i['found'], i['id']), reverse=True)[:80]
        data['checked'] = today
        with open(OUT, 'w', encoding='utf-8') as f:
            json.dump(data, f, ensure_ascii=False, indent=1)
            f.write('\n')

    print(f'확인 {today}: 새 대회 공지 {len(new)}건' + (f" (seed: {','.join(sorted(seed_srcs))})" if seed_srcs else ''))
    for i in new:
        print(f"- {i['title']} (게시 {i['posted']}, 대회 {i['date']}, {i['place']}) {post_url(i['src'], i['id'])}")
    summary = os.environ.get('GITHUB_STEP_SUMMARY')
    fresh = [i for i in new if not i['seed']]
    if summary and fresh:
        with open(summary, 'a', encoding='utf-8') as f:
            f.write(f'## 새 대회 공지 {len(fresh)}건\n' + ''.join(f"- [{i['src']}] {i['title']} (게시 {i['posted']}, 대회 {i['date']}, {i['place']})\n" for i in fresh))


if __name__ == '__main__':
    main()
