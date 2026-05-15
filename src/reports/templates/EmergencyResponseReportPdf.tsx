import { ReportPdfLayout } from '@/reports/components/ReportPdfLayout';
import type { EmergencyResponseReportData } from '@/reports/types';

interface EmergencyResponseReportPdfProps {
  data: EmergencyResponseReportData;
}

export function EmergencyResponseReportPdf({ data }: EmergencyResponseReportPdfProps) {
  return <ReportPdfLayout data={data} />;
}
