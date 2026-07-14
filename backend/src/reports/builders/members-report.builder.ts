import ExcelJS from 'exceljs';
import { MembersReportData } from '../interfaces/report-data.interface';

export async function buildMembersReportXlsx(data: MembersReportData): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook();

  const summarySheet = workbook.addWorksheet('Загальна інформація');
  summarySheet.addRow(['Загальна кількість членів', data.totalMembers]);
  summarySheet.addRow([]);
  summarySheet.addRow(['Статус', 'Кількість']);
  Object.entries(data.byStatus).forEach(([status, count]) => summarySheet.addRow([status, count]));
  summarySheet.addRow([]);
  summarySheet.addRow(['Тип членства', 'Кількість']);
  Object.entries(data.byType).forEach(([type, count]) => summarySheet.addRow([type, count]));

  const growthSheet = workbook.addWorksheet('Динаміка зростання');
  growthSheet.addRow(['Місяць', 'Нових членів']);
  data.growth.forEach((row) => growthSheet.addRow([row.month, row.count]));

  const expiringSheet = workbook.addWorksheet('Закінчується членство');
  expiringSheet.addRow(['ПІБ', 'Email', 'Дата закінчення']);
  data.expiringSoon.forEach((member) =>
    expiringSheet.addRow([member.fullName, member.email, member.expiresAt.slice(0, 10)]),
  );

  const buffer = await workbook.xlsx.writeBuffer();
  return Buffer.from(buffer);
}
