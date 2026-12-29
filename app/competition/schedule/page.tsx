// 대회 일정: 공문과 지난 개최일로 추측한 올해 대회 일정 + 서울시·경기도검도회 새 공지
// DB를 쓰지 않는 정적 페이지. 데이터는 lib/schedule/, 새 공지는 lib/schedule/notices.json(GitHub Actions가 갱신)
import AppLayout from '@/components/AppLayout';
import CompetitionSubTabs from '@/components/CompetitionSubTabs';
import ScheduleView, { Notices } from '@/components/schedule/ScheduleView';
import notices from '@/lib/schedule/notices.json';

export default function CompetitionSchedulePage() {
  return (
    <AppLayout>
      <h1 className="text-xl font-bold mb-4" style={{ color: '#00462A' }}>대회 기록</h1>

      <CompetitionSubTabs active="schedule" />

      <ScheduleView notices={notices as Notices} />
    </AppLayout>
  );
}
