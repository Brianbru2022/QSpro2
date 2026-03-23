/**
 * Client-side PDF export for BoQ using jsPDF.
 */
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import type { Project, BoQBill, BoQSection, BoQItem } from '@/types';
import { getSectionItems } from './calculations';

const COST_TYPES = ['PRICED', 'PROVISIONAL_SUM', 'PC_SUM'] as const;

function isCostItem(item: BoQItem): boolean {
  return COST_TYPES.includes(item.type as (typeof COST_TYPES)[number]);
}

function sectionTotal(section: BoQSection): number {
  return getSectionItems(section).reduce((acc, item) => acc + (isCostItem(item) ? item.total : 0), 0);
}

function billNetTotal(bill: BoQBill): number {
  return bill.sections.reduce((acc, section) => acc + sectionTotal(section), 0);
}

export function exportBillToPdf(project: Project, bill: BoQBill): { blob: Blob; filename: string } {
  const doc = new jsPDF({ format: 'a4', unit: 'mm' });
  const pageW = doc.internal.pageSize.getWidth();
  const margin = 20;
  let y = margin;

  doc.setFontSize(20);
  doc.setFont('helvetica', 'bold');
  doc.text(project.name, margin, y);
  y += 8;

  doc.setFontSize(9);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(100, 100, 100);
  doc.text(
    `${project.client || '-'} | ${project.location || '-'} | REF: ${project.reference || '-'}`,
    margin,
    y
  );
  y += 6;

  doc.setTextColor(0, 0, 0);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.text('BILL OF QUANTITIES', pageW - margin, y, { align: 'right' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7);
  doc.setTextColor(120, 120, 120);
  doc.text(`Generated ${new Date().toLocaleDateString()}`, pageW - margin, y + 5, { align: 'right' });
  doc.setTextColor(0, 0, 0);
  y += 14;

  doc.setDrawColor(0, 0, 0);
  doc.setLineWidth(0.5);
  doc.line(margin, y, pageW - margin, y);
  y += 15;

  doc.setFillColor(240, 240, 240);
  doc.rect(margin, y, pageW - 2 * margin, 12, 'F');
  doc.setFontSize(14);
  doc.setFont('helvetica', 'bold');
  doc.text(bill.name, margin + 4, y + 8);
  y += 20;

  const head = [['Ref', 'Description', 'Unit', 'Qty', 'Rate', 'Total']];
  const body: string[][] = [];

  for (const section of bill.sections) {
    body.push(['', section.name, '', '', '', 'SECTION']);

    for (const item of getSectionItems(section)) {
      const cost = isCostItem(item);
      body.push([
        cost ? item.reference || '' : '',
        item.description,
        cost ? String(item.unit || '') : '',
        cost ? Number(item.quantity).toFixed(3) : '',
        cost ? `GBP ${Number(item.rate).toLocaleString(undefined, { minimumFractionDigits: 2 })}` : '',
        cost ? `GBP ${Number(item.total).toLocaleString(undefined, { minimumFractionDigits: 2 })}` : '',
      ]);
    }

    const subTotal = sectionTotal(section);
    body.push(['', '', '', '', 'Section Sub-Total', `GBP ${subTotal.toLocaleString(undefined, { minimumFractionDigits: 2 })}`]);
  }

  autoTable(doc, {
    head,
    body,
    startY: y,
    margin: { left: margin, right: margin },
    theme: 'plain',
    headStyles: { fontStyle: 'bold', fontSize: 8, fillColor: [255, 255, 255] },
    bodyStyles: { fontSize: 9 },
    columnStyles: {
      0: { cellWidth: 18 },
      1: { cellWidth: 'auto' },
      2: { cellWidth: 18 },
      3: { cellWidth: 22, halign: 'right' },
      4: { cellWidth: 28, halign: 'right' },
      5: { cellWidth: 28, halign: 'right' },
    },
  });

  const tableMeta = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable;
  y = (tableMeta?.finalY ?? y) + 20;

  const net = billNetTotal(bill);
  const ohpPct = project.ohpPercentage ?? 0;
  const ohp = net * (ohpPct / 100);
  const gross = net + ohp;

  const totalX = pageW - margin - 50;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text('Net Total', totalX - 45, y);
  doc.text(`GBP ${net.toLocaleString(undefined, { minimumFractionDigits: 2 })}`, totalX + 30, y);
  y += 10;

  doc.text(`OH&P (${ohpPct}%)`, totalX - 45, y);
  doc.text(`GBP ${ohp.toLocaleString(undefined, { minimumFractionDigits: 2 })}`, totalX + 30, y);
  y += 12;

  doc.setLineWidth(0.3);
  doc.line(totalX - 50, y, totalX + 50, y);
  y += 10;

  doc.setFontSize(12);
  doc.text('Gross Total', totalX - 45, y);
  doc.text(`GBP ${gross.toLocaleString(undefined, { minimumFractionDigits: 2 })}`, totalX + 30, y);

  const filename = `${project.name}-${bill.name}.pdf`.replace(/\s+/g, '_');
  const blob = doc.output('blob');
  return { blob, filename };
}
