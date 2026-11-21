import PDFDocument from 'pdfkit';
import { IAnalysis } from '../models/Analysis';

const DISCLAIMER =
  'This report provides decision-support analysis to assist candidate self-evaluation. ' +
  'Scores do not constitute hiring decisions.';

export function generateAnalysisPdf(analysis: IAnalysis, roleName: string): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ margin: 50, size: 'A4' });
    const chunks: Buffer[] = [];

    doc.on('data', (chunk: Buffer) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    // Header
    doc
      .fontSize(20)
      .font('Helvetica-Bold')
      .text('Resume Analysis Report', { align: 'center' });
    doc.moveDown(0.5);

    // Disclaimer
    doc
      .fontSize(9)
      .font('Helvetica-Oblique')
      .fillColor('#555555')
      .text(DISCLAIMER, { align: 'center' });
    doc.moveDown(1);
    doc.fillColor('#000000');

    // Role
    doc.fontSize(13).font('Helvetica-Bold').text('Target Role');
    doc.fontSize(12).font('Helvetica').text(roleName);
    doc.moveDown(0.8);

    // Coverage
    doc.fontSize(13).font('Helvetica-Bold').text('Skill Coverage');
    doc.fontSize(12).font('Helvetica').text(`${analysis.coveragePercent}%`);
    doc.moveDown(0.8);

    // Completeness
    doc.fontSize(13).font('Helvetica-Bold').text('Resume Completeness Score');
    doc.fontSize(12).font('Helvetica').text(`${analysis.completenessScore}%`);
    doc.moveDown(0.8);

    // Matched skills
    doc.fontSize(13).font('Helvetica-Bold').text('Matched Skills');
    if (analysis.matchedSkills.length > 0) {
      doc.fontSize(11).font('Helvetica').text(analysis.matchedSkills.join(', '));
    } else {
      doc.fontSize(11).font('Helvetica').fillColor('#888888').text('None detected').fillColor('#000000');
    }
    doc.moveDown(0.8);

    // Missing skills
    doc.fontSize(13).font('Helvetica-Bold').text('Missing Skills');
    if (analysis.missingSkills.length > 0) {
      doc.fontSize(11).font('Helvetica').text(analysis.missingSkills.join(', '));
    } else {
      doc.fontSize(11).font('Helvetica').fillColor('#888888').text('None — great coverage!').fillColor('#000000');
    }
    doc.moveDown(0.8);

    // Suggestions
    if (analysis.suggestions.length > 0) {
      doc.fontSize(13).font('Helvetica-Bold').text('Suggestions to Improve');
      doc.fontSize(11).font('Helvetica');
      analysis.suggestions.forEach((s, i) => {
        doc.text(`${i + 1}. ${s}`);
      });
    }

    doc.end();
  });
}

