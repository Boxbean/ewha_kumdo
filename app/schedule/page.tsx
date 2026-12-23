// 하단 탭 [예상일정] — 대회 기록 > 대회 일정(/competition/schedule)과 같은 화면을 하위 탭 없이 보여줌
import AppLayout from '@/components/AppLayout';
import ScheduleView, { Notices } from '@/components/schedule/ScheduleView';
import notices from '@/lib/schedule/notices.json';

export default function SchedulePage() {
  return (
    <AppLayout>
      <h1 className="text-xl font-bold mb-4" style={{ color: '#00462A' }}>대회 일정</h1>

      <ScheduleView notices={notices as Notices} />
    </AppLayout>
  );
}
