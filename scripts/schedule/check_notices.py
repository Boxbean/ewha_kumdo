"""서울시검도회 게시판의 새 대회 공지를 확인해 notices.json에 기록한다.

- 게시판 첫 페이지만 읽는다(월·금 2회 실행 기준이면 충분).
- 제목에 대회 관련 단어가 있는 글만 고른다.
- 처음 보는 글만 상세 페이지를 열어 게시일과 첨부파일 이름을 적는다. 첨부파일은 받지 않는다.
- --seed: 지금 있는 글을 "이미 본 글"로 기록한다(새 공지로 띄우지 않음).

표준 라이브러리만 쓴다. 사용: python scripts/schedule/check_notices.py [--seed]
결과: lib/schedule/notices.json (대회 일정 페이지의 '새 공지')
"""
import datetime
import html
import json
import os
import re
import sys
import urllib.request

BASE = 'http://www.seoulkumdo.org'  # HTTPS 인증서가 다른 도메인 것이라 HTTP로 접속
LIST = BASE + '/bbs/board.php?bo_table=seoulkumdo&shsubid=6'
UA = 'Mozilla/5.0 (compatible; kumdo-schedule-checker)'
KEY = re.compile(r'대회|선수권|페스티벌|요강')
SKIP = re.compile(r'설문|논문|모집|단증|심사')
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
OUT = os.path.join(ROOT, 'lib', 'schedule', 'notices.json')
KST = datetime.timezone(datetime.timedelta(hours=9))


def get(url):
    req = urllib.request.Request(url, headers={'User-Agent': UA})
    with urllib.request.urlopen(req, timeout=30) as r:
        return r.read().decode('utf-8', 'replace')


def clean(s):
    return re.sub(r'\s+', ' ', html.unescape(re.sub(r'<[^>]+>', ' ', s))).strip()


def detail(wid):
    p = get(f'{BASE}/bbs/board.php?bo_table=seoulkumdo&wr_id={wid}')
    title = None
    m = re.search(r'id="bo_v_title"[^>]*>([\s\S]*?)</h2>', p)
    if m:
        title = re.sub(r'\s*페이지 정보$', '', clean(m.group(1))).strip() or None
    posted = None
    m = re.search(r'(\d{2,4})-(\d{2})-(\d{2}) \d{2}:\d{2}', p)
    if m:
        y = m.group(1)
        posted = f"{'20' + y if len(y) == 2 else y}-{m.group(2)}-{m.group(3)}"
    files = [re.sub(r'\s*\([\d.]+\s*[KMG]?B?\)$', '', clean(x))
             for x in re.findall(r'download\.php[^"]*"[^>]*>([\s\S]*?)</a>', p)]
    return title, posted, [f for f in files if f]


def main():
    seed = '--seed' in sys.argv
    today = datetime.datetime.now(KST).date().isoformat()
    try:
        with open(OUT, encoding='utf-8') as f:
            data = json.load(f)
    except FileNotFoundError:
        data = {'checked': None, 'items': []}
    seen = {i['id'] for i in data['items']}

    posts = {}
    for m in re.finditer(r'<a[^>]+href="[^"]*wr_id=(\d+)[^"]*"[^>]*>([\s\S]*?)</a>', get(LIST)):
        wid, title = int(m.group(1)), re.sub(r'\s*댓글\s*\d+개$', '', clean(m.group(2)))
        if title and wid not in posts:
            posts[wid] = title

    new = []
    for wid, title in sorted(posts.items(), reverse=True):
        if wid in seen or not KEY.search(title) or SKIP.search(title):
            continue
        posted, files = None, []
        try:
            t, posted, files = detail(wid)
            title = t or title
        except Exception as e:  # 상세 페이지가 실패해도 목록 정보로 기록
            print(f'상세 페이지 실패 {wid}: {e}')
        new.append({'id': wid, 'title': title, 'posted': posted, 'files': files, 'found': today, 'seed': seed})

    data['items'] = sorted(new + data['items'], key=lambda i: -i['id'])[:60]
    data['checked'] = today
    with open(OUT, 'w', encoding='utf-8') as f:
        json.dump(data, f, ensure_ascii=False, indent=1)
        f.write('\n')

    print(f'확인 {today}: 새 대회 공지 {len(new)}건' + (' (seed)' if seed else ''))
    for i in new:
        print(f"- {i['title']} (게시 {i['posted']}) {BASE}/bbs/board.php?bo_table=seoulkumdo&wr_id={i['id']}")
    summary = os.environ.get('GITHUB_STEP_SUMMARY')
    if summary and new and not seed:
        with open(summary, 'a', encoding='utf-8') as f:
            f.write(f'## 새 대회 공지 {len(new)}건\n' + ''.join(f"- {i['title']} (게시 {i['posted']})\n" for i in new))


if __name__ == '__main__':
    main()
