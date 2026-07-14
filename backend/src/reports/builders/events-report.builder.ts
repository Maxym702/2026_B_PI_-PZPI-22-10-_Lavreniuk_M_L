import ExcelJS from 'exceljs';
import { EventsReportData } from '../interfaces/report-data.interface';

export async function buildEventsReportXlsx(data: EventsReportData): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook();

  const summarySheet = workbook.addWorksheet('Загальна інформація');
  summarySheet.addRow(['Загальна кількість заходів', data.totalEvents]);
  summarySheet.addRow([]);
  summarySheet.addRow(['Статус', 'Кількість']);
  Object.entries(data.byStatus).forEach(([status, count]) => summarySheet.addRow([status, count]));
  summarySheet.addRow([]);
  summarySheet.addRow(['Усього реєстрацій', data.attendance.totalRegistrations]);
  summarySheet.addRow(['Відвідали', data.attendance.totalAttended]);
  summarySheet.addRow(['Рівень відвідуваності, %', (data.attendance.attendanceRate * 100).toFixed(1)]);

  const popularSheet = workbook.addWorksheet('Популярні заходи');
  popularSheet.addRow(['Назва заходу', 'Кількість реєстрацій']);
  data.popularEvents.forEach((event) => popularSheet.addRow([event.title, event.registrationsCount]));

  const buffer = await workbook.xlsx.writeBuffer();
  return Buffer.from(buffer);
}
