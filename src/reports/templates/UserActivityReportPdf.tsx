import { ReportPdfLayout } from '@/reports/components/ReportPdfLayout';
import type { UserActivityReportData } from '@/reports/types';

interface UserActivityReportPdfProps {
  data: UserActivityReportData;
}

export function UserActivityReportPdf({ data }: UserActivityReportPdfProps) {
  return <ReportPdfLayout data={data} />;
}
