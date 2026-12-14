const PDFDocument = require('pdfkit');
const { business, tz } = require('../config/env');

const GOLD = '#b8923a';
/** columns: [{label, key, width, align?, fmt?}] — widths en puntos (área útil A4: 515). */
function send(res, filename, { title, subtitle, columns, rows, totals = [] }) {
  const doc = new PDFDocument({ margin: 40, size: 'A4', bufferPages: true });
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  doc.pipe(res);
  doc.rect(0, 0, 595, 80).fill('#0b0b0b');
  doc.fillColor(GOLD).font('Helvetica-Bold').fontSize(20).text(business.name.toUpperCase(), 40, 24);
  doc.fillColor('#ffffff').font('Helvetica').fontSize(11).text(title, 40, 50);
  doc.fillColor('#555').fontSize(9).text(subtitle, 40, 92);
  doc.text('Generado: ' + new Date().toLocaleString('es-GT', { timeZone: tz }), 40, 92, { width: 515, align: 'right' });
  let y = 118;
  const header = () => {
    doc.rect(40, y, 515, 20).fill('#1a1a1a');
    let x = 44;
    doc.fillColor(GOLD).font('Helvetica-Bold').fontSize(8.5);
    columns.forEach((c) => { doc.text(c.label, x, y + 6, { width: c.width - 6, align: c.align || 'left' }); x += c.width; });
    y += 24;
  };
  header();
  rows.forEach((r, i) => {
    if (y > 770) { doc.addPage(); y = 40; header(); }
    if (i % 2) doc.rect(40, y - 3, 515, 16).fill('#f4f1ea');
    let x = 44;
    doc.fillColor('#111').font('Helvetica').fontSize(8.5);
    columns.forEach((c) => { const v = r[c.key]; doc.text(String(c.fmt ? c.fmt(v, r) : v ?? ''), x, y, { width: c.width - 6, align: c.align || 'left', lineBreak: false, ellipsis: true }); x += c.width; });
    y += 16;
  });
  if (!rows.length) doc.fillColor('#777').fontSize(10).text('Sin datos para el período seleccionado.', 40, y + 6);
  y += 14;
  if (totals.length) {
    if (y > 740) { doc.addPage(); y = 40; }
    doc.moveTo(40, y).lineTo(555, y).strokeColor(GOLD).stroke();
    y += 8;
    totals.forEach(([k, v]) => { doc.fillColor('#111').font('Helvetica-Bold').fontSize(10).text(`${k}: ${v}`, 40, y); y += 15; });
  }
  const { count } = doc.bufferedPageRange();
  for (let i = 0; i < count; i++) { doc.switchToPage(i); doc.fillColor('#888').font('Helvetica').fontSize(8).text(`Página ${i + 1} de ${count}`, 40, 815, { width: 515, align: 'center', lineBreak: false }); }
  doc.end();
}
module.exports = { send };
