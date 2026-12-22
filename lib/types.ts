export type Angle = '전면' | '후면' | '기타';

export interface VideoChapter {
  label: string;
  seconds: number;
}

export interface Video {
  id: string;
  youtube_url: string;
  title: string;
  date: string;        // YYYY-MM-DD
  angle: Angle;
  participants: string[];
  topic?: string;
  uploader?: string;
  competition_id?: string | null;  // 대회 연결 (null = 일반 훈련 영상)
  bracket_match_id?: string | null; // 대진표 매치 연결 (대진표에서 클릭 시 바로 재생)
  chapters?: VideoChapter[];        // 구간 표시 — 가장 이른 구간이 운동 시작점
  created_at: string;
  // 조인 데이터 (목록 조회 시 포함, 카드에 대회명/상대 노출용)
  competition?: { name: string } | null;
  bracket_match?: {
    player1_name?: string;
    player1_club?: string;
    player1_is_ours: boolean;
    player2_name?: string;
    player2_club?: string;
    player2_is_ours: boolean;
  } | null;
}

export type ShortsPlatform = 'youtube' | 'instagram' | 'other';

export interface Shorts {
  id: string;
  video_url: string;
  platform: ShortsPlatform;
  title: string;
  thumbnail_url?: string | null;
  submitter_name?: string;
  created_at: string;
}

export type FeedbackVideoType = 'video' | 'shorts';

export interface FeedbackComment {
  id: string;
  feedback_post_id: string;
  parent_id?: string | null; // 대댓글이면 부모 댓글 id (1단계까지만)
  body: string;
  author_name?: string;
  like_count?: number;
  is_author?: boolean; // 게시글 글쓴이가 남긴 댓글/답글 (말풍선 꼬리가 왼쪽)
  created_at: string;
}

export interface FeedbackPost {
  id: string;
  video_id?: string | null;
  shorts_id?: string | null;
  video_type: FeedbackVideoType; // API가 video_id/shorts_id로부터 파생해서 내려줌 (DB 컬럼 아님)
  title?: string | null;     // 요청 요약 (카드의 메인 문구) — 개편 전 글은 없음
  timestamp_seconds: number; // 본문 첫 번째 타임스탬프 (개편 후에는 본문 안의 시간 표기가 기준)
  body: string;
  author_name?: string;
  created_at: string;
  // 조인 데이터
  video?: (Pick<Video, 'id' | 'title' | 'youtube_url' | 'date' | 'chapters'> &
    Partial<Pick<Video, 'participants' | 'uploader' | 'competition_id' | 'bracket_match_id' | 'topic' | 'competition' | 'bracket_match'>>) | null;
  shorts?: (Pick<Shorts, 'id' | 'title' | 'video_url' | 'platform' | 'thumbnail_url'> & Partial<Pick<Shorts, 'submitter_name'>>) | null;
  comment_count?: number;
  comments?: FeedbackComment[];
}

export interface SeriesThumbnail {
  series_key: string;
  thumbnail_url?: string;
  updated_at: string;
}

export interface Venue {
  id: string;
  name: string;
  address?: string;
  parking_info?: string;
  court_count?: number;
  floor_type?: string;
  size_memo?: string;
  access_memo?: string;
  nearby_info?: string;
  notes?: string;
  created_at: string;
}

export interface Competition {
  id: string;
  name: string;        // "사회인대회"
  year: number;
  date_start?: string; // YYYY-MM-DD
  date_end?: string;
  venue_id?: string | null;
  result_summary?: string;
  entry_fee?: number;
  notes?: string;
  created_at: string;
  // 조인 데이터 (조회 시 포함)
  venue?: Venue;
  participants?: CompetitionParticipant[];
  files?: CompetitionFile[];
  videos?: Video[];
  bracket_matches?: BracketMatch[];
}

export interface CompetitionParticipant {
  id: string;
  competition_id: string;
  name: string;
  gender?: '여' | '남' | '혼성';
  division?: string;   // 자유 입력: "여자부", "30대 혼성부" 등
  dan_kyu?: string;    // 당시 기준 단/급
  result?: string;     // "8강", "우승", "예선탈락"
  notes?: string;
}

export interface CompetitionFile {
  id: string;
  competition_id: string;
  file_type?: string;  // "팸플릿", "대진표", "결과지", "사진"
  file_url: string;
  file_name?: string;
  created_at: string;
}

export type BracketSide = 'A' | 'B' | 'final';
export type WinnerSlot = 'player1' | 'player2';

export interface BracketMatch {
  id: string;
  competition_id: string;
  division: string;      // "남자노년부" 등
  event_type: string;    // "개인전" | "단체전"
  side: BracketSide;
  round: number;         // 1 = 해당 side의 첫 라운드, 결승 쪽으로 갈수록 증가
  match_no: number;      // (side, round) 내 왼쪽부터 1-index
  match_label?: string;  // 매치 코드 표기용 (예: "5-8"), 점수 아님
  player1_name?: string;
  player1_club?: string;
  player1_is_ours: boolean;
  player2_name?: string;
  player2_club?: string;
  player2_is_ours: boolean;
  winner_slot?: WinnerSlot | null;
  is_bye: boolean;
  third_place_match: boolean;
  notes?: string;
  created_at: string;
  updated_at: string;
  // 조인 데이터 (조회 시 포함) — 이 매치에 연결된 영상들 (여러 각도 등으로 여러 개일 수 있음)
  videos?: Video[];
}
