export interface SummaryStat {
  label: string;
  value: string | number;
}

export interface TableColumn {
  key: string;
  label: string;
}

export interface ReportInsight {
  title: string;
  description: string;
}

export interface BaseReportPdfData {
  reportTitle: string;
  generatedAt: string;
  preparedBy: string;
  summary: SummaryStat[];
  columns: TableColumn[];
  rows: Record<string, string | number>[];
  insights: ReportInsight[];
}

export interface UserActivityReportData extends BaseReportPdfData {}
export interface AppointmentAnalyticsReportData extends BaseReportPdfData {}
export interface ResourceUtilizationReportData extends BaseReportPdfData {}
export interface EmergencyResponseReportData extends BaseReportPdfData {}
export interface BranchPerformanceReportData extends BaseReportPdfData {}
