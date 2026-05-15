import { Document, Page, StyleSheet, Text, View } from '@react-pdf/renderer';
import type { BaseReportPdfData } from '@/reports/types';

const styles = StyleSheet.create({
  page: {
    paddingTop: 36,
    paddingBottom: 46,
    paddingHorizontal: 36,
    fontSize: 10,
    color: '#111827',
    fontFamily: 'Helvetica',
  },
  cover: {
    borderBottomWidth: 1,
    borderBottomColor: '#D1D5DB',
    paddingBottom: 12,
    marginBottom: 12,
  },
  appTitle: {
    fontSize: 18,
    fontFamily: 'Helvetica-Bold',
    color: '#0F172A',
    marginBottom: 4,
  },
  reportTitle: {
    fontSize: 14,
    fontFamily: 'Helvetica-Bold',
    marginBottom: 6,
  },
  metaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    color: '#374151',
    marginTop: 2,
  },
  sectionTitle: {
    fontSize: 11,
    fontFamily: 'Helvetica-Bold',
    marginTop: 12,
    marginBottom: 6,
    color: '#111827',
  },
  summaryGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 6,
  },
  summaryCard: {
    width: '48%',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: 4,
    padding: 8,
    backgroundColor: '#F9FAFB',
  },
  summaryLabel: {
    color: '#6B7280',
    fontSize: 9,
    marginBottom: 2,
  },
  summaryValue: {
    fontSize: 12,
    fontFamily: 'Helvetica-Bold',
  },
  table: {
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: 4,
    overflow: 'hidden',
    marginBottom: 8,
  },
  tableHeader: {
    flexDirection: 'row',
    backgroundColor: '#EEF2FF',
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
  },
  tableHeaderCell: {
    flex: 1,
    fontFamily: 'Helvetica-Bold',
    fontSize: 9,
    paddingVertical: 6,
    paddingHorizontal: 6,
  },
  tableRow: {
    flexDirection: 'row',
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
  },
  tableCell: {
    flex: 1,
    paddingVertical: 6,
    paddingHorizontal: 6,
    fontSize: 9,
  },
  empty: {
    borderWidth: 1,
    borderColor: '#F3F4F6',
    borderRadius: 4,
    padding: 10,
    color: '#6B7280',
  },
  insightBox: {
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: 4,
    padding: 8,
    marginBottom: 6,
    backgroundColor: '#F9FAFB',
  },
  insightTitle: {
    fontFamily: 'Helvetica-Bold',
    marginBottom: 2,
  },
  footer: {
    position: 'absolute',
    bottom: 18,
    left: 36,
    right: 36,
    textAlign: 'center',
    color: '#6B7280',
    fontSize: 9,
  },
});

interface ReportPdfLayoutProps {
  data: BaseReportPdfData;
}

export function ReportPdfLayout({ data }: ReportPdfLayoutProps) {
  return (
    <Document>
      <Page size="A4" style={styles.page}>
        <View style={styles.cover}>
          <Text style={styles.appTitle}>HealthConnect</Text>
          <Text style={styles.reportTitle}>{data.reportTitle}</Text>
          <View style={styles.metaRow}>
            <Text>Generated: {data.generatedAt}</Text>
            <Text>Prepared by: {data.preparedBy}</Text>
          </View>
        </View>

        <Text style={styles.sectionTitle}>Summary Statistics</Text>
        <View style={styles.summaryGrid}>
          {data.summary.map((item) => (
            <View key={item.label} style={styles.summaryCard}>
              <Text style={styles.summaryLabel}>{item.label}</Text>
              <Text style={styles.summaryValue}>{String(item.value)}</Text>
            </View>
          ))}
        </View>

        <Text style={styles.sectionTitle}>Main Data Table</Text>
        {data.rows.length === 0 ? (
          <Text style={styles.empty}>No data available for this report period.</Text>
        ) : (
          <View style={styles.table}>
            <View style={styles.tableHeader}>
              {data.columns.map((column) => (
                <Text key={column.key} style={styles.tableHeaderCell}>
                  {column.label}
                </Text>
              ))}
            </View>
            {data.rows.map((row, index) => (
              <View key={`${row[data.columns[0]?.key] ?? 'row'}-${index}`} style={styles.tableRow}>
                {data.columns.map((column) => (
                  <Text key={`${column.key}-${index}`} style={styles.tableCell}>
                    {String(row[column.key] ?? '-')}
                  </Text>
                ))}
              </View>
            ))}
          </View>
        )}

        <Text style={styles.sectionTitle}>Insights</Text>
        {data.insights.length === 0 ? (
          <Text style={styles.empty}>No data available for this report period.</Text>
        ) : (
          <View>
            {data.insights.map((insight) => (
              <View key={insight.title} style={styles.insightBox}>
                <Text style={styles.insightTitle}>{insight.title}</Text>
                <Text>{insight.description}</Text>
              </View>
            ))}
          </View>
        )}

        <Text
          style={styles.footer}
          render={({ pageNumber, totalPages }) => `Page ${pageNumber} of ${totalPages}`}
          fixed
        />
      </Page>
    </Document>
  );
}
