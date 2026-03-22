import * as XLSX from 'xlsx';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { Document, Packer, Paragraph, Table, TableRow, TableCell, WidthType } from 'docx';
import { saveAs } from 'file-saver';

/**
 * Excel Export
 */
export function exportToExcel(reports, branding = {}) {
  if (!reports || reports.length === 0) return;
  const wb = XLSX.utils.book_new();
  const { agencyName } = branding;

  // Summary Sheet
  const summaryData = reports.map(r => ({
    'URL': r.url,
    'Total Issues': r.points.filter(p => !!p.isIssue).length,
    'Audit Status': 'Complete',
    'Prepared By': agencyName || 'AI SEO Strategist'
  }));
  const wsSummary = XLSX.utils.json_to_sheet(summaryData);
  XLSX.utils.book_append_sheet(wb, wsSummary, "Main Summary");

  // Detailed Sheets - dynamically map the user's selected points
  const checklistPoints = reports[0].points.map(p => p.name);

  checklistPoints.forEach((pointName, index) => {
    const pointData = reports.map(r => {
      const p = r.points.find(pt => pt.name === pointName) || {};
      return {
        'URL': r.url,
        'Existing State': p.existing || 'N/A',
        'AI Recommendation': p.suggested || 'N/A'
      };
    });
    const ws = XLSX.utils.json_to_sheet(pointData);
    const safeSheetName = `${index + 1}. ${pointName}`.replace(/[\\[\\]\\*\\\\\\?\\:]/g, '').substring(0, 31);
    XLSX.utils.book_append_sheet(wb, ws, safeSheetName);
  });

  XLSX.writeFile(wb, `${agencyName ? agencyName.replace(/\\s+/g, '_') : 'SEO'}_Report_${new Date().toISOString().split('T')[0]}.xlsx`);
}

/**
 * PDF Export
 */
export function exportToPdf(reports, branding = {}) {
  if (!reports || reports.length === 0) return;
  const doc = new jsPDF();
  const { agencyName, agencyWebsite, agencyColor } = branding;
  
  const title = agencyName ? `${agencyName} SEO Audit` : "AI SEO Strategist Audit";
  const primaryColor = agencyColor || '#3b82f6';

  doc.setFontSize(22);
  doc.setTextColor(primaryColor);
  doc.text(title, 14, 22);
  
  doc.setFontSize(10);
  doc.setTextColor(100);
  doc.text(`Generated: ${new Date().toLocaleString()}`, 14, 30);
  
  if (agencyWebsite) {
    doc.text(`Prepared by: ${agencyWebsite}`, 14, 36);
  }

  reports.forEach((report, rIndex) => {
    if (rIndex > 0) doc.addPage();
    
    doc.setFontSize(14);
    doc.setTextColor(0);
    // Move starting Y down if website is present
    doc.text(`Target URL: ${report.url}`, 14, agencyWebsite ? 50 : 45);
    
    const tableData = report.points.map(p => [
      p.name, 
      p.existing, 
      p.suggested
    ]);
    
    autoTable(doc, {
      startY: agencyWebsite ? 60 : 55,
      head: [['Factor', 'Existing State', 'Recommendation']],
      body: tableData,
      theme: 'grid',
      headStyles: { fillColor: primaryColor, fontSize: 9 },
      styles: { fontSize: 7, cellPadding: 2 },
      columnStyles: {
        0: { cellWidth: 50 },
        1: { cellWidth: 65 },
        2: { cellWidth: 65 }
      }
    });
  });

  doc.save(`${agencyName ? agencyName.replace(/\\s+/g, '_') : 'SEO'}_Report_${new Date().toISOString().split('T')[0]}.pdf`);
}

/**
 * Word Export
 */
export async function exportToWord(reports, branding = {}) {
  if (!reports || reports.length === 0) return;
  const { agencyName } = branding;

  const sections = reports.map(report => ({
    properties: {},
    children: [
      new Paragraph({ text: agencyName ? `${agencyName} SEO AUDIT: ${report.url}` : `SEO AUDIT: ${report.url}`, heading: 'Title' }),
      new Paragraph({ text: "" }),
      new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        rows: [
          new TableRow({
            children: [
              new TableCell({ children: [new Paragraph("Factor")], width: { size: 30, type: WidthType.PERCENTAGE } }),
              new TableCell({ children: [new Paragraph("Existing")], width: { size: 35, type: WidthType.PERCENTAGE } }),
              new TableCell({ children: [new Paragraph("Recommendation")], width: { size: 35, type: WidthType.PERCENTAGE } }),
            ],
          }),
          ...report.points.map(p => new TableRow({
            children: [
              new TableCell({ children: [new Paragraph(p.name)] }),
              new TableCell({ children: [new Paragraph(p.existing)] }),
              new TableCell({ children: [new Paragraph(p.suggested)] }),
            ],
          }))
        ],
      }),
      new Paragraph({ text: "", pageBreakBefore: true }),
    ],
  }));

  const doc = new Document({ sections });
  const blob = await Packer.toBlob(doc);
  saveAs(blob, `${agencyName ? agencyName.replace(/\\s+/g, '_') : 'SEO'}_Report_${new Date().toISOString().split('T')[0]}.docx`);
}
