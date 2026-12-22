import Link from 'next/link';
import { Video } from '@/lib/types';
import { formatDate } from '@/lib/utils';
import SectionTitle from './SectionTitle';
import VideoCard from './VideoCard';

interface Props {
  /** 없으면(대회 연결 없이 올라온 영상 묶음) "전체보기" 링크를 숨김 */
  competitionId?: string;
  name: string;
  date: string;
  videos: Video[];
}

// 홈: 대회 하나(또는 영상이 많은 하루)의 경기 영상들을 가로 스크롤 한 줄로 — 대회는 하루에 영상이 수십 개라
// 히어로(큰 영상 하나 + 앵글 탭)나 2열 그리드로 두면 한 영상만 크게 보이거나 홈이 대회 영상으로 꽉 참
export default function HomeCompetitionRow({ competitionId, name, date, videos }: Props) {
  return (
    <section data-tour="home-videos">
      <div className="flex items-baseline justify-between mb-2">
        <SectionTitle sub={competitionId ? formatDate(date) : undefined}>{name}</SectionTitle>
        {competitionId && (
          <Link href={`/competition/${competitionId}`} className="text-xs py-2 -my-2 pl-3 flex-shrink-0" style={{ color: '#6B7280' }}>
            전체보기 ›
          </Link>
        )}
      </div>
      <div className="flex gap-2.5 overflow-x-auto pb-1 -mx-4 px-4 md:-mx-6 md:px-6 snap-x scroll-px-4 md:scroll-px-6">
        {videos.map((v) => (
          <div key={v.id} className="flex-shrink-0 w-40 sm:w-52 snap-start">
            <VideoCard video={v} autoplay />
          </div>
        ))}
      </div>
    </section>
  );
}
