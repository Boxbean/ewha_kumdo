// 대회 일정(/competition/schedule) 원자료 — DB를 쓰지 않는 정적 데이터
// occ = 과거 개최일. src: 'doc'(대회 공문) | 'cal'(달력 기록). unc: 날짜가 하루 다를 수 있음
// confirmed = 그 해 공문이 나온 대회. rule = 패턴 대신 사람이 정한 추정
// 새 공문이 나오면 해당 대회에 confirmed를 넣는다. 연락처·계좌는 넣지 않는다.

export type Region = '서울' | '인천' | '경기' | '지방' | '기타';
export type Confidence = '높음' | '보통' | '낮음';

export interface Occurrence {
  d: string;
  e?: string;
  src: 'doc' | 'cal';
  doc?: string;
  round?: number;
  unc?: boolean;
  note?: string;
}

export interface ScheduleSeries {
  id: string;
  name: string;
  short: string;
  region: Region;
  place?: string;
  org?: string;
  note?: string;
  occ: Occurrence[];
  confirmed?: { d: string; e?: string; round: number; doc: string; note?: string };
  rule?: { d: string; e?: string; conf: Confidence; why: string };
}

export const SCHEDULE_YEAR = 2027;
export const SCHEDULE_UPDATED = '2026-12-23';

// 출처: 우주항공청 2027년 월력요항 보도자료(2026-06-29), 한국천문연구원 월력 자료
export const HOLIDAYS: Record<string, string> = {
  '2027-01-01': '신정', '2027-02-06': '설 연휴', '2027-02-07': '설날', '2027-02-08': '설 연휴',
  '2027-02-09': '대체공휴일', '2027-03-01': '삼일절', '2027-05-01': '노동절', '2027-05-03': '대체공휴일',
  '2027-05-05': '어린이날', '2027-05-13': '부처님오신날', '2027-06-06': '현충일', '2027-07-17': '제헌절',
  '2027-07-19': '대체공휴일', '2027-08-15': '광복절', '2027-08-16': '대체공휴일', '2027-09-14': '추석 연휴',
  '2027-09-15': '추석', '2027-09-16': '추석 연휴', '2027-10-03': '개천절', '2027-10-04': '대체공휴일',
  '2027-10-09': '한글날', '2027-10-11': '대체공휴일', '2027-12-25': '성탄절', '2027-12-27': '대체공휴일',
};

export const FESTIVALS: [string, string, string][] = [
  ['2027-02-06', '2027-02-09', '설 연휴'],
  ['2027-09-14', '2027-09-16', '추석 연휴'],
];

export const SERIES: ScheduleSeries[] = [
  { id: 'daeseon', name: '대선기 종별 OPEN 검도대회', short: '대선기', region: '경기',
    place: '고양시청체육관(문예회관)', org: '대선검도회·고양시검도회',
    confirmed: { d: '2027-01-23', e: '2027-01-24', round: 30, doc: '제30회 대선기 대회요강',
      note: '신청마감 2027-01-11(월) 21:00, 대선검도회 홈페이지에서 신청' },
    occ: [
    { d: '2024-02-25', src: 'doc', round: 27, doc: '제27회 대선기 대회요강', note: '구리시체육관' },
    { d: '2025-02-16', src: 'doc', round: 28, doc: '제28회 대선기 대회요강', note: '구리시체육관' },
    { d: '2026-02-07', src: 'doc', round: 29, doc: '제29회 대선기 대회요강', note: '고양어울림누리체육센터' }] },
  { id: 'incheon-spring', name: '인천시 대회 (봄)', short: '인천시대회(봄)', region: '인천', occ: [
    { d: '2026-03-21', e: '2026-03-22', src: 'cal' }] },
  { id: 'geumcheon-hj', name: '금천구청장기 검도대회', short: '금천구청장기', region: '서울',
    place: '금천구민문화체육센터', org: '금천구검도회', occ: [
    { d: '2024-11-17', src: 'doc', round: 25, doc: '제25회 금천구회장기 공문' },
    { d: '2025-04-20', src: 'doc', round: 26, doc: '제26회 금천구회장기 공문' },
    { d: '2026-04-12', src: 'doc', round: 27, doc: '제27회 금천구회장기 공문' }] },
  { id: 'daechukjeon', name: '대축전 대회', short: '대축전', region: '기타', occ: [
    { d: '2026-04-24', e: '2026-04-26', src: 'cal' }] },
  { id: 'sahoein', name: '사회인검도대회', short: '사회인대회', region: '기타', occ: [
    { d: '2024-06-08', e: '2024-06-09', src: 'cal' },
    { d: '2026-07-11', e: '2026-07-12', src: 'cal' }] },
  { id: 'gangdong-cj', name: '강동구청장배 검도대회', short: '강동구청장기', region: '서울',
    org: '강동구검도회', occ: [
    { d: '2025-08-24', src: 'doc', round: 25, doc: '제25회 강동구청장배 공문' }] },
  { id: 'gyeonggi', name: '경기도지사배 검도대회', short: '경기도지사기', region: '경기', occ: [
    { d: '2026-07-18', src: 'cal' }] },
  { id: 'incheon-hj', name: '인천시회장기 검도대회', short: '인천시회장기', region: '인천', occ: [
    { d: '2026-08-08', e: '2026-08-09', src: 'cal' }] },
  { id: 'jeongeup', name: '정읍시장배 생활체육 검도대회', short: '정읍시장기', region: '지방',
    place: '정읍 국민체육센터', org: '정읍시검도회·전북특별자치도검도회', occ: [
    { d: '2024-03-16', e: '2024-03-17', src: 'doc', round: 7, doc: '제7회 정읍시장배 대회요강' },
    { d: '2025-12-20', e: '2025-12-21', src: 'doc', round: 8, doc: '제8회 정읍시장배 대회요강' },
    { d: '2026-08-08', e: '2026-08-09', src: 'doc', round: 9, doc: '제9회 정읍시장배 대회요강' }] },
  { id: 'gapyeong', name: '가평특별군 전국 검도 페스티벌', short: '가평페스티벌', region: '경기',
    place: '한석봉체육관(가평종합운동장)', org: '가평군검도회', occ: [
    { d: '2024-10-04', e: '2024-10-06', src: 'doc', doc: '2024 잣고을 가평군 어울림 통합 검도대회 공지' },
    { d: '2025-11-28', e: '2025-11-30', src: 'doc', doc: '2025 가평특별군 페스티벌 연기 공지',
      note: '원래 10/17~19였으나 체육관 보수공사로 연기' },
    { d: '2026-08-15', e: '2026-08-17', src: 'doc', doc: '2026 가평특별군 페스티벌 대회사항' }],
    rule: { d: '2027-08-14', e: '2027-08-16', conf: '보통',
      why: '2026년에는 광복절(토)부터 대체공휴일(월)까지 3일 연휴에 열렸습니다. 2027년의 같은 연휴는 8/14(토)~16(월)입니다.' } },
  { id: 'gangbuk', name: '강북구청장배 겸 회장배 검도대회', short: '강북구청장기', region: '서울',
    place: '강북웰빙체육관', org: '강북구검도회', occ: [
    { d: '2024-09-07', src: 'doc', round: 21, doc: '제21회 강북구청장배 공문' },
    { d: '2025-09-06', src: 'doc', round: 22, doc: '제22회 강북구청장배 공문' },
    { d: '2026-09-05', src: 'doc', round: 23, doc: '제23회 강북구청장배 공문' }] },
  { id: 'geumcheon-cj', name: '금천구청장기 검도대회', short: '금천구청장기', region: '서울',
    place: '금천구민문화체육센터', org: '금천구검도회', occ: [
    { d: '2024-06-02', src: 'doc', round: 24, doc: '제24회 금천구청장기 공문' },
    { d: '2025-12-07', src: 'doc', round: 25, doc: '제25회 금천구청장기 공문', note: '일정변경 공지' },
    { d: '2026-09-06', src: 'doc', round: 26, doc: '제26회 금천구청장기 공문' }] },
  { id: 'seodaemun', name: '서대문구 검도대회', short: '서대문구대회', region: '서울', occ: [
    { d: '2024-09-22', src: 'cal' }, { d: '2025-09-14', src: 'cal' }, { d: '2026-09-06', src: 'cal' }] },
  { id: 'incheon-fall', name: '인천시 대회 (가을)', short: '인천시대회(가을)', region: '인천', occ: [
    { d: '2025-11-09', src: 'cal' }, { d: '2026-09-20', src: 'cal' }] },
  { id: 'chugye', name: '추계 서울시 검도대회', short: '추계서울시대회', region: '서울',
    note: '2026년에는 개천절 대체공휴일(월)에 열렸습니다. 2027년 10/4(월)도 개천절 대체공휴일입니다.', occ: [
    { d: '2024-09-29', src: 'cal', unc: true }, { d: '2025-10-26', src: 'cal' }, { d: '2026-10-05', src: 'cal' }] },
  { id: 'junggu', name: '중구청장기 및 회장기 검도대회', short: '중구청장기', region: '서울',
    place: '충무스포츠센터', org: '서울 중구검도회', note: '2025년에 처음 열린 대회입니다.', occ: [
    { d: '2025-11-08', src: 'doc', round: 1, doc: '제1회 중구청장기 공문' }, { d: '2026-10-24', src: 'cal' }] },
  { id: 'gwanak', name: '관악구청장기 검도대회', short: '관악구청장기', region: '서울',
    place: '관악구민체육센터', org: '관악구검도회',
    note: '제17회(2024) 다음 회차가 제18회(2026)라 2025년에는 열리지 않은 것으로 보입니다.', occ: [
    { d: '2024-06-29', src: 'doc', round: 17, doc: '제17회 관악구청장기 요강' },
    { d: '2026-11-14', src: 'doc', round: 18, doc: '제18회 관악구청장기 요강' }] },
  { id: 'incheon-jb', name: '인천시 종별 검도대회', short: '인천시종별대회', region: '인천', occ: [
    { d: '2024-11-16', src: 'cal' }] },
  { id: 'yeonsu', name: '연수구 검도대회', short: '연수구대회', region: '인천', occ: [
    { d: '2026-11-21', src: 'cal', unc: true }] },
  { id: 'dobong', name: '도봉구청장기 겸 회장기 검도대회', short: '도봉구청장기', region: '서울',
    place: '창동문화체육센터', org: '도봉구검도회', occ: [
    { d: '2024-11-30', src: 'doc', round: 13, doc: '제13회 도봉구청장기 공문' },
    { d: '2025-06-21', src: 'doc', round: 14, doc: '제14회 도봉구청장기 공문' },
    { d: '2026-12-12', src: 'doc', round: 15, doc: '제15회 도봉구청장기 공문' }] },
  { id: 'seocho', name: '서초구 회장배 검도대회(오픈)', short: '서초구회장기', region: '서울',
    place: '서초구 종합체육관', org: '서초구검도회', occ: [
    { d: '2024-09-21', src: 'cal', unc: true },
    { d: '2025-11-22', src: 'doc', round: 15, doc: '제15회 서초구 회장배 요강' },
    { d: '2026-12-13', src: 'doc', round: 16, doc: '제16회 서초구 회장배 요강' }] },
  { id: 'gangdong', name: '강동구회장배 검도대회', short: '강동구회장기', region: '서울',
    place: '강일구민체육센터(2026)', org: '강동구검도회', occ: [
    { d: '2024-11-17', src: 'doc', round: 25, doc: '제25회 강동구회장배 공문' },
    { d: '2025-12-07', src: 'doc', round: 26, doc: '제26회 강동구회장배 공문' },
    { d: '2026-12-06', src: 'doc', round: 27, doc: '제27회 강동구회장배 공문' }] },
  { id: 'dongdaemun', name: '서울 동대문구회장배 생활체육 오픈 검도 단별선수권대회', short: '동대문구회장기',
    region: '서울', place: '동대문구체육관', org: '동대문구검도회',
    note: '공문 파일 이름이 "서울 단별대회"여서, 달력의 "단별대회"(2026-12-20)를 같은 대회로 묶었습니다.', occ: [
    { d: '2024-12-07', src: 'doc', doc: '2024 동대문구회장배 단별선수권 공문' },
    { d: '2026-12-20', src: 'cal', note: '달력 제목은 "단별대회"' }] },
];
