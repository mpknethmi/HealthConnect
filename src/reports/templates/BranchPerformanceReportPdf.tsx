import { ReportPdfLayout } from '@/reports/components/ReportPdfLayout';
import type { BranchPerformanceReportData } from '@/reports/types';

interface BranchPerformanceReportPdfProps {
  data: BranchPerformanceReportData;
}

export function BranchPerformanceReportPdf({ data }: BranchPerformanceReportPdfProps) {
  return <ReportPdfLayout data={data} />;
}
