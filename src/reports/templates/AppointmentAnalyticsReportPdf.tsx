import { ReportPdfLayout } from '@/reports/components/ReportPdfLayout';
import type { AppointmentAnalyticsReportData } from '@/reports/types';

interface AppointmentAnalyticsReportPdfProps {
  data: AppointmentAnalyticsReportData;
}

export function AppointmentAnalyticsReportPdf({ data }: AppointmentAnalyticsReportPdfProps) {
  return <ReportPdfLayout data={data} />;
}
