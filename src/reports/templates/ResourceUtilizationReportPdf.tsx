import { ReportPdfLayout } from '@/reports/components/ReportPdfLayout';
import type { ResourceUtilizationReportData } from '@/reports/types';

interface ResourceUtilizationReportPdfProps {
  data: ResourceUtilizationReportData;
}

export function ResourceUtilizationReportPdf({ data }: ResourceUtilizationReportPdfProps) {
  return <ReportPdfLayout data={data} />;
}
