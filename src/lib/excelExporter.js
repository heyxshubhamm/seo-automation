import * as XLSX from 'xlsx';

/**
 * Generates a multi-sheet Excel report from the analysis results.
 * @param {Array} reports - Array of analysis reports (one per URL).
 */
export function generateExcelReport(reports) {
  const wb = XLSX.utils.book_new();

  // 1. Main Sheet: Summary of all URLs
  const summaryData = reports.map(r => ({
    'URL': r.url,
    'Existing Issues': r.points.filter(p => p.existing.toLowerCase().includes('missing') || p.existing.toLowerCase().includes('no')).length + " flagged",
    'Recommendations': r.points.length + " points analyzed"
  }));
  const wsSummary = XLSX.utils.json_to_sheet(summaryData);
  XLSX.utils.book_append_sheet(wb, wsSummary, "Main Summary");

  // 2. Individual Point Sheets (14 sheets)
  const checklistPoints = [
    "Target Keywords", "Title Tag", "H1 Tag", "Meta Description", 
    "URL Slug", "Body Content", "Content Quality", "Header Structure",
    "Internal Links", "Visual Content", "Schema Markup", "Robots.txt",
    "Page Speed", "Mobile Friendliness"
  ];

  checklistPoints.forEach((pointName, index) => {
    const pointData = reports.map(r => ({
      'URL': r.url,
      'Existing': r.points[index].existing,
      'Suggested': r.points[index].suggested
    }));
    
    // Sheet names must be <= 31 characters
    const safeSheetName = `${index + 1}. ${pointName}`.substring(0, 31);
    const ws = XLSX.utils.json_to_sheet(pointData);
    XLSX.utils.book_append_sheet(wb, ws, safeSheetName);
  });

  // Export the file
  XLSX.writeFile(wb, `SEO_Report_${new Date().toISOString().split('T')[0]}.xlsx`);
}
