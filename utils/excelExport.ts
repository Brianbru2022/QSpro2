
import ExcelJS from 'exceljs';
import { Project, TradePackage, BoQBill, BoQSection, BoQItem } from '../types';
import { getSectionItems } from './calculations';

export const exportProjectToExcel = async (project: Project, trades: TradePackage[]) => {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'QS Pro App';
  workbook.lastModifiedBy = 'QS Pro App';
  workbook.created = new Date();
  workbook.modified = new Date();

  // --- SHEET 1: SUMMARY ---
  const summarySheet = workbook.addWorksheet('Project Summary');
  
  summarySheet.columns = [
    { header: 'Item', key: 'item', width: 30 },
    { header: 'Value', key: 'value', width: 20 },
  ];

  summarySheet.addRow({ item: 'Project Name', value: project.name });
  summarySheet.addRow({ item: 'Client', value: project.client || 'N/A' });
  summarySheet.addRow({ item: 'Location', value: project.location || 'N/A' });
  summarySheet.addRow({ item: 'Date', value: new Date().toLocaleDateString() });
  summarySheet.addRow({}); // spacer
  summarySheet.addRow({ item: 'TOTAL PROJECT VALUE', value: 0 }); // Placeholder
  
  // Style Summary
  summarySheet.getRow(1).font = { bold: true, size: 14 };
  summarySheet.getRow(6).font = { bold: true, size: 12 };
  summarySheet.getCell('B6').numFmt = '"£"#,##0.00';

  // --- SHEET 2: BILL OF QUANTITIES ---
  const boqSheet = workbook.addWorksheet('Bill of Quantities');
  
  boqSheet.columns = [
    { header: 'Ref', key: 'ref', width: 10, style: { alignment: { vertical: 'top' } } },
    { header: 'Description', key: 'desc', width: 60, style: { alignment: { wrapText: true, vertical: 'top' } } },
    { header: 'Unit', key: 'unit', width: 10, style: { alignment: { vertical: 'top', horizontal: 'center' } } },
    { header: 'Qty', key: 'qty', width: 12, style: { alignment: { vertical: 'top', horizontal: 'right' } } },
    { header: 'Rate (£)', key: 'rate', width: 15, style: { alignment: { vertical: 'top', horizontal: 'right' } } },
    { header: 'Total (£)', key: 'total', width: 15, style: { alignment: { vertical: 'top', horizontal: 'right' } } },
    { header: 'Trade Package', key: 'trade', width: 20, style: { alignment: { vertical: 'top' } } },
    { header: 'Notes', key: 'notes', width: 30, style: { alignment: { wrapText: true, vertical: 'top' } } },
  ];

  // Header Styling
  const headerRow = boqSheet.getRow(1);
  headerRow.font = { bold: true, color: { argb: 'FFFFFFFF' } };
  headerRow.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1E293B' } }; // Slate 900
  headerRow.alignment = { vertical: 'middle', horizontal: 'center' };

  const { finalTotalRow } = addBoqSheetContent(boqSheet, project.bills, trades, project.ohpPercentage);
  if (finalTotalRow) {
    summarySheet.getCell('B6').value = { formula: `'Bill of Quantities'!F${finalTotalRow.number}`, result: 0 };
  }

  await downloadExcelWorkbook(workbook, `BoQ-${project.name.replace(/\s+/g, '_')}.xlsx`);
};

/** Build BoQ worksheet content for one or more bills (shared styling and columns). */
function addBoqSheetContent(
  boqSheet: ExcelJS.Worksheet,
  bills: BoQBill[],
  trades: TradePackage[],
  projectOhpPercentage: number
): { billTotalRows: number[]; grandTotalRow?: ExcelJS.Row; ohpRow?: ExcelJS.Row; finalTotalRow?: ExcelJS.Row } {
  const billTotalRows: number[] = [];

  bills.forEach(bill => {
    // Bill Header
    const billRow = boqSheet.addRow({ desc: bill.name.toUpperCase() });
    billRow.font = { bold: true, size: 12 };
    billRow.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE2E8F0' } }; // Slate 200
    
    const sectionTotalRows: number[] = [];

    bill.sections.forEach(section => {
      // Section Header
      const sectionRow = boqSheet.addRow({ desc: section.name });
      sectionRow.font = { bold: true, color: { argb: 'FF475569' } }; // Slate 600
      sectionRow.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF1F5F9' } }; // Slate 100

      const itemTotalRows: number[] = [];

      getSectionItems(section).forEach(item => {
        const trade = trades.find(t => t.id === item.tradePackageId)?.name || '';
        const isCost = ['PRICED', 'PROVISIONAL_SUM', 'PC_SUM'].includes(item.type);
        
        const rowData = {
          ref: isCost ? item.reference : '',
          desc: item.description,
          unit: isCost ? item.unit : '',
          qty: isCost ? item.quantity : '',
          rate: isCost ? item.rate : '',
          total: '', 
          trade: trade,
          notes: ''
        };

        const row = boqSheet.addRow(rowData);
        const rowNum = row.number;

        // Styling based on type
        if (item.type === 'GENERAL_HEADING') {
          row.font = { bold: true, size: 11, underline: true };
        } else if (item.type === 'MAJOR_HEADING') {
          row.font = { bold: true };
        } else if (item.type === 'COMMENT') {
          row.font = { italic: true, color: { argb: 'FF64748B' } };
        } else if (isCost) {
          // Formula: Total = Qty * Rate
          row.getCell('total').value = { formula: `D${rowNum}*E${rowNum}`, result: item.total };
          
          row.getCell('qty').numFmt = '#,##0.000';
          row.getCell('rate').numFmt = '"£"#,##0.00';
          row.getCell('total').numFmt = '"£"#,##0.00';
          
          itemTotalRows.push(rowNum);
        }
      });

      // Section Sub-total Row
      const subTotalRow = boqSheet.addRow({
        desc: `SUB-TOTAL: ${section.name}`.toUpperCase(),
        total: itemTotalRows.length > 0 
          ? { formula: `SUM(${itemTotalRows.map(r => `F${r}`).join(',')})`, result: 0 }
          : 0
      });
      subTotalRow.font = { bold: true };
      subTotalRow.getCell('total').numFmt = '"£"#,##0.00';
      subTotalRow.getCell('desc').alignment = { horizontal: 'right' };
      sectionTotalRows.push(subTotalRow.number);
    });

    // Bill Total Row
    const billTotalRow = boqSheet.addRow({
      desc: `TOTAL FOR ${bill.name}`.toUpperCase(),
      total: sectionTotalRows.length > 0
        ? { formula: `SUM(${sectionTotalRows.map(r => `F${r}`).join(',')})`, result: 0 }
        : 0
    });
    billTotalRow.font = { bold: true, size: 11 };
    billTotalRow.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF8FAFC' } };
    billTotalRow.getCell('total').numFmt = '"£"#,##0.00';
    billTotalRow.getCell('desc').alignment = { horizontal: 'right' };
    billTotalRows.push(billTotalRow.number);
    
    boqSheet.addRow({}); // spacer
  });

  // Grand Total Row
  const grandTotalRow = boqSheet.addRow({
    desc: 'GRAND TOTAL (NET)',
    total: billTotalRows.length > 0
      ? { formula: `SUM(${billTotalRows.map(r => `F${r}`).join(',')})`, result: 0 }
      : 0
  });
  grandTotalRow.font = { bold: true, size: 12 };
  grandTotalRow.getCell('total').numFmt = '"£"#,##0.00';
  grandTotalRow.getCell('desc').alignment = { horizontal: 'right' };

  // OH&P Row
  const ohpRow = boqSheet.addRow({
    desc: `OVERHEADS & PROFIT (${projectOhpPercentage}%)`,
    total: { formula: `F${grandTotalRow.number}*${projectOhpPercentage / 100}`, result: 0 }
  });
  ohpRow.font = { bold: true, color: { argb: 'FFD97706' } }; // Amber 600
  ohpRow.getCell('total').numFmt = '"£"#,##0.00';
  ohpRow.getCell('desc').alignment = { horizontal: 'right' };

  // Final Total Row
  const finalTotalRow = boqSheet.addRow({
    desc: 'TOTAL PROJECT VALUE (GROSS)',
    total: { formula: `F${grandTotalRow.number}+F${ohpRow.number}`, result: 0 }
  });
  finalTotalRow.font = { bold: true, size: 14 };
  finalTotalRow.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFEFF6FF' } }; // Blue 50
  finalTotalRow.getCell('total').numFmt = '"£"#,##0.00';
  finalTotalRow.getCell('desc').alignment = { horizontal: 'right' };

  return { billTotalRows, grandTotalRow, ohpRow, finalTotalRow };
}

async function downloadExcelWorkbook(workbook: ExcelJS.Workbook, filename: string) {
  const buffer = await workbook.xlsx.writeBuffer();
  const blob = new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  const url = window.URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  window.URL.revokeObjectURL(url);
}

export const exportBillToExcel = async (project: Project, bill: BoQBill, trades: TradePackage[]) => {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'QS Pro App';
  workbook.lastModifiedBy = 'QS Pro App';
  workbook.created = new Date();
  workbook.modified = new Date();

  const summarySheet = workbook.addWorksheet('Project Summary');
  summarySheet.columns = [
    { header: 'Item', key: 'item', width: 30 },
    { header: 'Value', key: 'value', width: 20 },
  ];
  summarySheet.addRow({ item: 'Project Name', value: project.name });
  summarySheet.addRow({ item: 'Bill', value: bill.name });
  summarySheet.addRow({ item: 'Client', value: project.client || 'N/A' });
  summarySheet.addRow({ item: 'Location', value: project.location || 'N/A' });
  summarySheet.addRow({ item: 'Date', value: new Date().toLocaleDateString() });
  summarySheet.addRow({});
  summarySheet.addRow({ item: 'BILL TOTAL (NET)', value: 0 });
  summarySheet.getRow(1).font = { bold: true, size: 14 };
  summarySheet.getRow(7).font = { bold: true, size: 12 };
  summarySheet.getCell('B7').numFmt = '"£"#,##0.00';

  const boqSheet = workbook.addWorksheet('Bill of Quantities');
  boqSheet.columns = [
    { header: 'Ref', key: 'ref', width: 10, style: { alignment: { vertical: 'top' } } },
    { header: 'Description', key: 'desc', width: 60, style: { alignment: { wrapText: true, vertical: 'top' } } },
    { header: 'Unit', key: 'unit', width: 10, style: { alignment: { vertical: 'top', horizontal: 'center' } } },
    { header: 'Qty', key: 'qty', width: 12, style: { alignment: { vertical: 'top', horizontal: 'right' } } },
    { header: 'Rate (£)', key: 'rate', width: 15, style: { alignment: { vertical: 'top', horizontal: 'right' } } },
    { header: 'Total (£)', key: 'total', width: 15, style: { alignment: { vertical: 'top', horizontal: 'right' } } },
    { header: 'Trade Package', key: 'trade', width: 20, style: { alignment: { vertical: 'top' } } },
    { header: 'Notes', key: 'notes', width: 30, style: { alignment: { wrapText: true, vertical: 'top' } } },
  ];
  const headerRow = boqSheet.getRow(1);
  headerRow.font = { bold: true, color: { argb: 'FFFFFFFF' } };
  headerRow.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1E293B' } };
  headerRow.alignment = { vertical: 'middle', horizontal: 'center' };

  const { finalTotalRow } = addBoqSheetContent(boqSheet, [bill], trades, project.ohpPercentage);
  if (finalTotalRow) {
    summarySheet.getCell('B7').value = { formula: `'Bill of Quantities'!F${finalTotalRow.number}`, result: 0 };
  }

  await downloadExcelWorkbook(
    workbook,
    `BoQ-${project.name.replace(/\s+/g, '_')}-${bill.name.replace(/\s+/g, '_')}.xlsx`
  );
};

/** Export a single section to Excel (formatted BoQ for that section only). */
export const exportSectionToExcel = async (
  project: Project,
  bill: BoQBill,
  section: BoQSection,
  trades: TradePackage[]
) => {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'QS Pro App';
  workbook.lastModifiedBy = 'QS Pro App';
  workbook.created = new Date();
  workbook.modified = new Date();

  const summarySheet = workbook.addWorksheet('Summary');
  summarySheet.columns = [
    { header: 'Item', key: 'item', width: 30 },
    { header: 'Value', key: 'value', width: 20 },
  ];
  summarySheet.addRow({ item: 'Project', value: project.name });
  summarySheet.addRow({ item: 'Bill', value: bill.name });
  summarySheet.addRow({ item: 'Section', value: section.name });
  summarySheet.addRow({ item: 'Date', value: new Date().toLocaleDateString() });
  summarySheet.addRow({});
  summarySheet.addRow({ item: 'SECTION TOTAL (NET)', value: 0 });
  summarySheet.getRow(1).font = { bold: true, size: 14 };
  summarySheet.getRow(6).font = { bold: true, size: 12 };
  summarySheet.getCell('B6').numFmt = '"£"#,##0.00';

  const boqSheet = workbook.addWorksheet('Bill of Quantities');
  boqSheet.columns = [
    { header: 'Ref', key: 'ref', width: 10, style: { alignment: { vertical: 'top' } } },
    { header: 'Description', key: 'desc', width: 60, style: { alignment: { wrapText: true, vertical: 'top' } } },
    { header: 'Unit', key: 'unit', width: 10, style: { alignment: { vertical: 'top', horizontal: 'center' } } },
    { header: 'Qty', key: 'qty', width: 12, style: { alignment: { vertical: 'top', horizontal: 'right' } } },
    { header: 'Rate (£)', key: 'rate', width: 15, style: { alignment: { vertical: 'top', horizontal: 'right' } } },
    { header: 'Total (£)', key: 'total', width: 15, style: { alignment: { vertical: 'top', horizontal: 'right' } } },
    { header: 'Trade Package', key: 'trade', width: 20, style: { alignment: { vertical: 'top' } } },
    { header: 'Notes', key: 'notes', width: 30, style: { alignment: { wrapText: true, vertical: 'top' } } },
  ];
  const headerRow = boqSheet.getRow(1);
  headerRow.font = { bold: true, color: { argb: 'FFFFFFFF' } };
  headerRow.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1E293B' } };
  headerRow.alignment = { vertical: 'middle', horizontal: 'center' };

  const syntheticBill: BoQBill = { id: bill.id, name: bill.name, sections: [section] };
  const { finalTotalRow } = addBoqSheetContent(boqSheet, [syntheticBill], trades, project.ohpPercentage ?? 0);
  if (finalTotalRow) {
    summarySheet.getCell('B6').value = { formula: `'Bill of Quantities'!F${finalTotalRow.number}`, result: 0 };
  }

  const safeName = section.name.replace(/[^\w\s-]/g, '').replace(/\s+/g, '_') || 'Section';
  await downloadExcelWorkbook(
    workbook,
    `BoQ-${project.name.replace(/\s+/g, '_')}-${bill.name.replace(/\s+/g, '_')}-${safeName}.xlsx`
  );
};

/** Export BoQ filtered to a single trade (all bills/sections, only items assigned to that trade). */
export const exportTradeBoQToExcel = async (project: Project, trade: TradePackage) => {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'QS Pro App';
  workbook.lastModifiedBy = 'QS Pro App';
  workbook.created = new Date();
  workbook.modified = new Date();

  const summarySheet = workbook.addWorksheet('Summary');
  summarySheet.columns = [
    { header: 'Item', key: 'item', width: 30 },
    { header: 'Value', key: 'value', width: 20 },
  ];
  summarySheet.addRow({ item: 'Project', value: project.name });
  summarySheet.addRow({ item: 'Trade package', value: trade.name });
  summarySheet.addRow({ item: 'Date', value: new Date().toLocaleDateString() });
  summarySheet.addRow({});
  summarySheet.addRow({ item: 'TRADE TOTAL (NET)', value: 0 });
  summarySheet.getRow(1).font = { bold: true, size: 14 };
  summarySheet.getRow(5).font = { bold: true, size: 12 };
  summarySheet.getCell('B5').numFmt = '"£"#,##0.00';

  const boqSheet = workbook.addWorksheet('Bill of Quantities');
  boqSheet.columns = [
    { header: 'Ref', key: 'ref', width: 10, style: { alignment: { vertical: 'top' } } },
    { header: 'Description', key: 'desc', width: 60, style: { alignment: { wrapText: true, vertical: 'top' } } },
    { header: 'Unit', key: 'unit', width: 10, style: { alignment: { vertical: 'top', horizontal: 'center' } } },
    { header: 'Qty', key: 'qty', width: 12, style: { alignment: { vertical: 'top', horizontal: 'right' } } },
    { header: 'Rate (£)', key: 'rate', width: 15, style: { alignment: { vertical: 'top', horizontal: 'right' } } },
    { header: 'Total (£)', key: 'total', width: 15, style: { alignment: { vertical: 'top', horizontal: 'right' } } },
    { header: 'Trade Package', key: 'trade', width: 20, style: { alignment: { vertical: 'top' } } },
    { header: 'Notes', key: 'notes', width: 30, style: { alignment: { wrapText: true, vertical: 'top' } } },
  ];
  const headerRow = boqSheet.getRow(1);
  headerRow.font = { bold: true, color: { argb: 'FFFFFFFF' } };
  headerRow.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1E293B' } };
  headerRow.alignment = { vertical: 'middle', horizontal: 'center' };

  const syntheticSections: BoQSection[] = [];
  project.bills.forEach((bill) => {
    bill.sections.forEach((section) => {
      const pendingHeaders: BoQItem[] = [];
      const tradeItems: BoQItem[] = [];
      getSectionItems(section).forEach((item) => {
        if (['GENERAL_HEADING', 'MAJOR_HEADING', 'SUB_SECTION', 'COMMENT'].includes(item.type)) {
          pendingHeaders.push(item);
        } else if (['PRICED', 'PROVISIONAL_SUM', 'PC_SUM'].includes(item.type) && item.tradePackageId === trade.id) {
          tradeItems.push(...pendingHeaders, item);
          pendingHeaders.length = 0;
        }
      });
      if (tradeItems.length > 0) {
        syntheticSections.push({
          id: section.id,
          name: `${bill.name} / ${section.name}`,
          items: tradeItems,
        });
      }
    });
  });

  if (syntheticSections.length === 0) {
    boqSheet.addRow({ desc: 'No items assigned to this trade.' });
    await downloadExcelWorkbook(
      workbook,
      `BoQ-${project.name.replace(/\s+/g, '_')}-Trade-${trade.name.replace(/\s+/g, '_')}.xlsx`
    );
    return;
  }

  const syntheticBill: BoQBill = {
    id: 'trade-filtered',
    name: `BoQ - ${trade.name}`,
    sections: syntheticSections,
  };
  const { finalTotalRow } = addBoqSheetContent(boqSheet, [syntheticBill], [trade], project.ohpPercentage ?? 0);
  if (finalTotalRow) {
    summarySheet.getCell('B5').value = { formula: `'Bill of Quantities'!F${finalTotalRow.number}`, result: 0 };
  }

  await downloadExcelWorkbook(
    workbook,
    `BoQ-${project.name.replace(/\s+/g, '_')}-Trade-${trade.name.replace(/\s+/g, '_')}.xlsx`
  );
};

export const exportTenderAnalysisToExcel = async (project: Project, trade: TradePackage) => {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'QS Pro App';
  workbook.created = new Date();

  const contractors = trade.contractors || [];
  
  // 1. Calculate Totals for Ranking
  const analysis = contractors.map(c => {
    let total = 0;
    project.bills.forEach(b => b.sections.forEach(s => getSectionItems(s).forEach(i => {
       if (i.type === 'PRICED' && i.tradePackageId === trade.id) {
           const rate = project.tenderData?.[i.id]?.[c.id] || 0;
           total += (i.quantity * rate);
       }
    })));
    return { id: c.id, name: c.name, total };
  }).sort((a, b) => a.total - b.total);

  const lowestTotal = analysis.length > 0 ? analysis[0].total : 0;

  // --- SHEET 1: TENDER SUMMARY ---
  const summarySheet = workbook.addWorksheet('Tender Summary');
  summarySheet.columns = [
     { header: 'Rank', key: 'rank', width: 10 },
     { header: 'Contractor', key: 'name', width: 40 },
     { header: 'Tender Total (£)', key: 'total', width: 20 },
     { header: 'Variance (£)', key: 'diff', width: 20 },
     { header: 'Variance (%)', key: 'diffPct', width: 15 },
  ];

  // Header Style
  summarySheet.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } };
  summarySheet.getRow(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1E293B' } };
  
  analysis.forEach((a, idx) => {
     const row = summarySheet.addRow({
        rank: idx + 1,
        name: a.name,
        total: a.total,
        diff: a.total - lowestTotal,
        diffPct: lowestTotal > 0 ? (a.total - lowestTotal) / lowestTotal : 0
     });
     row.getCell('total').numFmt = '£#,##0.00';
     row.getCell('diff').numFmt = '£#,##0.00';
     row.getCell('diffPct').numFmt = '0.00%';
     
     if (idx === 0) row.font = { bold: true, color: { argb: 'FF10B981' } }; // Green for winner
  });

  // --- SHEET 2: COMPARISON ---
  const compareSheet = workbook.addWorksheet('Comparison');
  const compareCols: any[] = [
     { header: 'Ref', key: 'ref', width: 10, style: { alignment: { vertical: 'top' } } },
     { header: 'Description', key: 'desc', width: 50, style: { alignment: { wrapText: true, vertical: 'top' } } },
     { header: 'Unit', key: 'unit', width: 8, style: { alignment: { vertical: 'top', horizontal: 'center' } } },
     { header: 'Qty', key: 'qty', width: 12, style: { alignment: { vertical: 'top', horizontal: 'right' } } },
  ];
  
  // Add columns for each contractor
  analysis.forEach(a => {
      compareCols.push({ header: `${a.name}\nRate`, key: `rate_${a.id}`, width: 15, style: { alignment: { vertical: 'top', horizontal: 'right' } } });
      compareCols.push({ header: `${a.name}\nTotal`, key: `total_${a.id}`, width: 15, style: { alignment: { vertical: 'top', horizontal: 'right' } } });
  });
  compareSheet.columns = compareCols;
  compareSheet.getRow(1).font = { bold: true };
  compareSheet.getRow(1).height = 30; // Taller header

  // --- SHEET 3: NEGOTIATION MIX (selected rates) ---
  const negotiationSheet = workbook.addWorksheet('Negotiation');
  negotiationSheet.columns = [
    { header: 'Ref', key: 'ref', width: 10 },
    { header: 'Description', key: 'desc', width: 50 },
    { header: 'Unit', key: 'unit', width: 8 },
    { header: 'Qty', key: 'qty', width: 12 },
    { header: 'Base Contractor', key: 'baseName', width: 20 },
    { header: 'Base Rate (£)', key: 'baseRate', width: 16 },
    { header: 'Selected From', key: 'selectedFrom', width: 20 },
    { header: 'Selected Rate (£)', key: 'selectedRate', width: 16 },
    { header: 'Selected Total (£)', key: 'selectedTotal', width: 18 },
    { header: 'Source Type', key: 'sourceType', width: 18 },
  ];
  negotiationSheet.getRow(1).font = { bold: true };

  // --- SHEETS 3+: INDIVIDUAL CONTRACTOR BILLS ---
  const contractorSheets: Record<string, ExcelJS.Worksheet> = {};
  analysis.forEach(a => {
     const sheetName = `Bill - ${a.name}`.substring(0, 31);
     const sheet = workbook.addWorksheet(sheetName);
     sheet.columns = [
        { header: 'Ref', key: 'ref', width: 10, style: { alignment: { vertical: 'top' } } },
        { header: 'Description', key: 'desc', width: 60, style: { alignment: { wrapText: true, vertical: 'top' } } },
        { header: 'Unit', key: 'unit', width: 10, style: { alignment: { vertical: 'top', horizontal: 'center' } } },
        { header: 'Qty', key: 'qty', width: 12, style: { alignment: { vertical: 'top', horizontal: 'right' } } },
        { header: 'Rate (£)', key: 'rate', width: 15, style: { alignment: { vertical: 'top', horizontal: 'right' } } },
        { header: 'Total (£)', key: 'total', width: 15, style: { alignment: { vertical: 'top', horizontal: 'right' } } },
     ];
     sheet.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } };
     sheet.getRow(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF000000' } };
     contractorSheets[a.id] = sheet;
  });

  // Populate Data with Context Handling
  project.bills.forEach(bill => {
      // Comparison Sheet Header
      compareSheet.addRow({ desc: bill.name.toUpperCase() }).font = { bold: true };
      
      // Individual Sheets Header
      Object.values(contractorSheets).forEach(s => {
          s.addRow({ desc: bill.name.toUpperCase() }).font = { bold: true };
      });

      bill.sections.forEach(section => {
          // Section headers
          compareSheet.addRow({ desc: section.name }).font = { bold: true, italic: true };
          negotiationSheet.addRow({ desc: section.name }).font = { bold: true, italic: true };
          Object.values(contractorSheets).forEach(s => {
             s.addRow({ desc: section.name }).font = { bold: true, italic: true };
          });

          // State to track printed context headers for this section block
          const contextState = {
             general: null as any,
             major: null as any,
             sub: null as any,
             lastPrintedId: ''
          };

          // Helper to print a non-priced item to all relevant sheets
          const printHeader = (item: any) => {
             if (item.id === contextState.lastPrintedId) return;

             const rowData = { ref: '', desc: item.description, unit: '', qty: '' };
             
             // Comparison
             const cRow = compareSheet.addRow(rowData);
             if (item.type === 'GENERAL_HEADING') cRow.font = { bold: true, underline: true };
             else if (item.type === 'MAJOR_HEADING') cRow.font = { bold: true };
             else if (item.type === 'COMMENT') cRow.font = { italic: true, color: { argb: 'FF64748B' } };

             // Individual
             Object.values(contractorSheets).forEach(s => {
                const row = s.addRow(rowData);
                if (item.type === 'GENERAL_HEADING') row.font = { bold: true, underline: true };
                else if (item.type === 'MAJOR_HEADING') row.font = { bold: true };
                else if (item.type === 'COMMENT') row.font = { italic: true, color: { argb: 'FF64748B' } };
             });
             
             contextState.lastPrintedId = item.id;
          };

          getSectionItems(section).forEach(item => {
             // Track Headers
             if (item.type === 'GENERAL_HEADING') { contextState.general = item; contextState.major = null; contextState.sub = null; }
             else if (item.type === 'MAJOR_HEADING') { contextState.major = item; contextState.sub = null; }
             else if (item.type === 'SUB_SECTION') { contextState.sub = item; }
             
             // If relevant Priced Item
             if (item.type === 'PRICED' && item.tradePackageId === trade.id) {
                 // Print preceding headers if they exist and haven't been printed "recently"
                 // Note: Ideally we check if they've been printed for *this specific sequence*.
                 // Simplified: If we hit a priced item, ensure its parents are visible.
                 // However, "forEach" is sequential. We just need to ensure we output the current context headers if they were the last ones seen.
                 
                 // Since we are iterating strictly, if we see a header, we store it. When we see a priced item, we check if we should print stored headers.
                 // But wait, if we have mixed trades, we only want to print headers if the NEXT priced item matches.
                 // The easiest way is to print them immediately when encountered IF we know there's a child later? No, that requires lookahead.
                 // Better: When we hit a MATCHING priced item, we check if we have unprinted headers in our buffer.
                 
                 // Let's use a "pending" buffer approach is tricky inside a standard loop without state reset.
                 // Actually, simpler: Just print headers if they are "active" and we haven't printed them since they were set.
                 
                 // Let's modify the loop to be stateful about "unprinted headers".
             }
          });
          
          // Re-iterate with stateful printing
          let pendingHeaders: any[] = [];
          
          getSectionItems(section).forEach(item => {
             if (['GENERAL_HEADING', 'MAJOR_HEADING', 'SUB_SECTION', 'COMMENT'].includes(item.type)) {
                pendingHeaders.push(item);
             } else if (item.type === 'PRICED') {
                 if (item.tradePackageId === trade.id) {
                     // Flush pending headers
                     pendingHeaders.forEach(h => printHeader(h));
                     pendingHeaders = [];
                     
                     // Print Priced Item
                     const baseData = {
                        ref: item.reference,
                        desc: item.description,
                        unit: item.unit,
                        qty: item.quantity,
                     };

                     // Comparison
                     const compareRowData: any = { ...baseData };
                     analysis.forEach(a => {
                         const rate = project.tenderData?.[item.id]?.[a.id] || 0;
                         compareRowData[`rate_${a.id}`] = rate;
                         compareRowData[`total_${a.id}`] = item.quantity * rate;
                     });
                     compareSheet.addRow(compareRowData);

                     // Negotiation sheet row (using NEGOTIATED pseudo-contractor if present)
                     const tenderRow = project.tenderData?.[item.id] || {};
                     const attrRow = project.tenderAttributes?.[item.id] || {};
                     const negAttrs = (attrRow as any).NEGOTIATED as { source?: string } | undefined;
                     const negRate = tenderRow.NEGOTIATED || 0;

                     // Decode negotiation metadata from source string
                     let sourceTypeLabel = '';
                     let baseContractorId: string | undefined;
                     let selectedContractorId: string | undefined;
                     if (negAttrs?.source && typeof negAttrs.source === 'string') {
                       const parts = negAttrs.source.split('|');
                       if (parts[0] === 'NEG_BASE' && parts.length >= 2) {
                         sourceTypeLabel = 'Base contractor';
                         baseContractorId = parts[1];
                         selectedContractorId = parts[1];
                       } else if (parts[0] === 'NEG_CHEAPER' && parts.length >= 3) {
                         sourceTypeLabel = 'Cheaper contractor';
                         baseContractorId = parts[1];
                         selectedContractorId = parts[2];
                       } else if (parts[0] === 'NEG_CHEAPEST_ALL' && parts.length >= 3) {
                         sourceTypeLabel = 'Cheapest of all';
                         baseContractorId = parts[1];
                         selectedContractorId = parts[2];
                       }
                     }

                     const baseContractor = baseContractorId
                       ? contractors.find(c => c.id === baseContractorId)
                       : undefined;
                     const selectedContractor = selectedContractorId
                       ? contractors.find(c => c.id === selectedContractorId)
                       : undefined;

                     const baseRate =
                       baseContractor && tenderRow[baseContractor.id] ? tenderRow[baseContractor.id] : 0;

                     const negotiationRow = negotiationSheet.addRow({
                       ref: item.reference,
                       desc: item.description,
                       unit: item.unit,
                       qty: item.quantity,
                       baseName: baseContractor?.name || '',
                       baseRate,
                       selectedFrom: selectedContractor?.name || '',
                       selectedRate: negRate || '',
                       selectedTotal: negRate ? item.quantity * negRate : '',
                       sourceType: sourceTypeLabel || '',
                     });

                     negotiationRow.getCell('baseRate').numFmt = '£#,##0.00';
                     negotiationRow.getCell('selectedRate').numFmt = '£#,##0.00';
                     negotiationRow.getCell('selectedTotal').numFmt = '£#,##0.00';

                     // Highlight selected rate in red if it comes from a cheaper / cheapest comparison
                     if (negAttrs?.source && (negAttrs.source.startsWith('NEG_CHEAPER') || negAttrs.source.startsWith('NEG_CHEAPEST_ALL'))) {
                       const selRateCell = negotiationRow.getCell('selectedRate');
                       selRateCell.fill = {
                         type: 'pattern',
                         pattern: 'solid',
                         fgColor: { argb: 'FFFEE2E2' }, // light red
                       };
                       selRateCell.border = {
                         top: { style: 'thin', color: { argb: 'FFEF4444' } },
                         bottom: { style: 'thin', color: { argb: 'FFEF4444' } },
                         left: { style: 'thin', color: { argb: 'FFEF4444' } },
                         right: { style: 'thin', color: { argb: 'FFEF4444' } },
                       };
                     }
                     
                     // Individual
                     analysis.forEach(a => {
                        const sheet = contractorSheets[a.id];
                        const rate = project.tenderData?.[item.id]?.[a.id] || 0;
                        const row = sheet.addRow({
                           ...baseData,
                           rate: rate,
                           total: item.quantity * rate
                        });
                        row.getCell('rate').numFmt = '£#,##0.00';
                        row.getCell('total').numFmt = '£#,##0.00';
                     });
                 }
             }
          });
          // Clear pending headers at end of section so they don't bleed to next section
          pendingHeaders = [];
      });
  });

  // Add Summary Totals
  analysis.forEach(a => {
     const sheet = contractorSheets[a.id];
     sheet.addRow({});
     const totalRow = sheet.addRow({
        desc: 'TENDER TOTAL',
        total: a.total
     });
     totalRow.font = { bold: true, size: 12 };
     totalRow.getCell('total').numFmt = '£#,##0.00';
     totalRow.getCell('total').fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFFEBAF' } };
  });

  // Export
  const buffer = await workbook.xlsx.writeBuffer();
  const blob = new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  const url = window.URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `TenderAnalysis-${trade.name.replace(/\s+/g, '_')}.xlsx`;
  anchor.click();
  window.URL.revokeObjectURL(url);
};

/** Blank tender document: one worksheet with bill/section structure and PRICED items (ref, description, unit, qty only; rate/total empty for contractors to fill). */
export const exportBlankTenderTemplate = async (project: Project, trade: TradePackage) => {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'QS Pro App';
  workbook.created = new Date();

  const sheetName = `Tender - ${trade.name}`.substring(0, 31);
  const sheet = workbook.addWorksheet(sheetName);
  sheet.columns = [
    { header: 'Ref', key: 'ref', width: 10, style: { alignment: { vertical: 'top' } } },
    { header: 'Description', key: 'desc', width: 60, style: { alignment: { wrapText: true, vertical: 'top' } } },
    { header: 'Unit', key: 'unit', width: 10, style: { alignment: { vertical: 'top', horizontal: 'center' } } },
    { header: 'Qty', key: 'qty', width: 12, style: { alignment: { vertical: 'top', horizontal: 'right' } } },
    { header: 'Rate (£)', key: 'rate', width: 15, style: { alignment: { vertical: 'top', horizontal: 'right' } } },
    { header: 'Total (£)', key: 'total', width: 15, style: { alignment: { vertical: 'top', horizontal: 'right' } } },
  ];
  sheet.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } };
  sheet.getRow(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1E293B' } };

  const printHeader = (item: BoQItem, s: ExcelJS.Worksheet) => {
    const rowData = { ref: '', desc: item.description, unit: '', qty: '' as number | '' };
    const row = s.addRow(rowData);
    if (item.type === 'GENERAL_HEADING') row.font = { bold: true, underline: true };
    else if (item.type === 'MAJOR_HEADING') row.font = { bold: true };
    else if (item.type === 'COMMENT') row.font = { italic: true, color: { argb: 'FF64748B' } };
  };

  project.bills.forEach((bill) => {
    sheet.addRow({ desc: bill.name.toUpperCase() }).font = { bold: true };
    bill.sections.forEach((section) => {
      sheet.addRow({ desc: section.name }).font = { bold: true, italic: true };
      let pendingHeaders: BoQItem[] = [];
      getSectionItems(section).forEach((item) => {
        if (['GENERAL_HEADING', 'MAJOR_HEADING', 'SUB_SECTION', 'COMMENT'].includes(item.type)) {
          pendingHeaders.push(item);
        } else if (item.type === 'PRICED' && item.tradePackageId === trade.id) {
          pendingHeaders.forEach((h) => printHeader(h, sheet));
          pendingHeaders = [];
          sheet.addRow({
            ref: item.reference,
            desc: item.description,
            unit: item.unit,
            qty: item.quantity,
            rate: '',
            total: '',
          });
          const r = sheet.lastRow;
          if (r) r.getCell('qty').numFmt = '#,##0.000';
        }
      });
    });
  });

  const buffer = await workbook.xlsx.writeBuffer();
  const blob = new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  const url = window.URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `Tender-Blank-${trade.name.replace(/\s+/g, '_')}.xlsx`;
  anchor.click();
  window.URL.revokeObjectURL(url);
};

/** One Excel with one sheet per contractor: same structure, ref/description/unit/qty only (blank rate/total for each contractor to fill). */
export const exportTenderSheetsTemplate = async (project: Project, trade: TradePackage) => {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'QS Pro App';
  workbook.created = new Date();

  const contractors = trade.contractors || [];
  const contractorSheets: Record<string, ExcelJS.Worksheet> = {};

  if (contractors.length === 0) {
    const fallbackSheet = workbook.addWorksheet('Instructions');
    fallbackSheet.addRow(['No contractors in this trade.']).font = { bold: true };
    fallbackSheet.addRow(['Add contractors to the trade, then export again to get one sheet per contractor.']);
    const buffer = await workbook.xlsx.writeBuffer();
    const blob = new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
    const url = window.URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `Tender-Sheets-${trade.name.replace(/\s+/g, '_')}.xlsx`;
    anchor.click();
    window.URL.revokeObjectURL(url);
    return;
  }

  contractors.forEach((c) => {
    const sheetName = `Bill - ${c.name}`.substring(0, 31);
    const sheet = workbook.addWorksheet(sheetName);
    sheet.columns = [
      { header: 'Ref', key: 'ref', width: 10, style: { alignment: { vertical: 'top' } } },
      { header: 'Description', key: 'desc', width: 60, style: { alignment: { wrapText: true, vertical: 'top' } } },
      { header: 'Unit', key: 'unit', width: 10, style: { alignment: { vertical: 'top', horizontal: 'center' } } },
      { header: 'Qty', key: 'qty', width: 12, style: { alignment: { vertical: 'top', horizontal: 'right' } } },
      { header: 'Rate (£)', key: 'rate', width: 15, style: { alignment: { vertical: 'top', horizontal: 'right' } } },
      { header: 'Total (£)', key: 'total', width: 15, style: { alignment: { vertical: 'top', horizontal: 'right' } } },
    ];
    sheet.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } };
    sheet.getRow(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF000000' } };
    contractorSheets[c.id] = sheet;
  });

  const printHeader = (item: BoQItem, s: ExcelJS.Worksheet) => {
    const rowData = { ref: '', desc: item.description, unit: '', qty: '' as number | '' };
    const row = s.addRow(rowData);
    if (item.type === 'GENERAL_HEADING') row.font = { bold: true, underline: true };
    else if (item.type === 'MAJOR_HEADING') row.font = { bold: true };
    else if (item.type === 'COMMENT') row.font = { italic: true, color: { argb: 'FF64748B' } };
  };

  project.bills.forEach((bill) => {
    Object.values(contractorSheets).forEach((s) => s.addRow({ desc: bill.name.toUpperCase() }).font = { bold: true });
    bill.sections.forEach((section) => {
      Object.values(contractorSheets).forEach((s) => s.addRow({ desc: section.name }).font = { bold: true, italic: true });
      let pendingHeaders: BoQItem[] = [];
      getSectionItems(section).forEach((item) => {
        if (['GENERAL_HEADING', 'MAJOR_HEADING', 'SUB_SECTION', 'COMMENT'].includes(item.type)) {
          pendingHeaders.push(item);
        } else if (item.type === 'PRICED' && item.tradePackageId === trade.id) {
          pendingHeaders.forEach((h) => Object.values(contractorSheets).forEach((s) => printHeader(h, s)));
          pendingHeaders = [];
          const rowData = {
            ref: item.reference,
            desc: item.description,
            unit: item.unit,
            qty: item.quantity,
            rate: '' as number | '',
            total: '' as number | '',
          };
          Object.values(contractorSheets).forEach((s) => {
            const row = s.addRow(rowData);
            row.getCell('qty').numFmt = '#,##0.000';
          });
        }
      });
    });
  });

  const buffer = await workbook.xlsx.writeBuffer();
  const blob = new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  const url = window.URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `Tender-Sheets-${trade.name.replace(/\s+/g, '_')}.xlsx`;
  anchor.click();
  window.URL.revokeObjectURL(url);
};

