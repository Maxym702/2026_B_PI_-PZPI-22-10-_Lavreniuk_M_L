import { MembersReportData } from '../interfaces/report-data.interface';
import { escapeHtml } from './html-escape.util';

const REPORT_STYLES = `
  * { box-sizing: border-box; }
  body { font-family: 'DejaVu Sans', Arial, sans-serif; color: #1a1a1a; margin: 0; padding: 0; font-size: 13px; }
  h1 { font-size: 20px; font-weight: 600; text-align: center; margin: 0 0 16px; }
  h2 { font-size: 15px; font-weight: 600; margin: 24px 0 8px; border-bottom: 1px solid #ddd; padding-bottom: 4px; }
  table { width: 100%; border-collapse: collapse; margin-bottom: 8px; }
  th, td { text-align: left; padding: 6px 8px; border-bottom: 1px solid #eee; }
  th { background: #f5f5f5; font-weight: 600; }
  .summary { font-size: 14px; margin-bottom: 8px; }
  .bar-row { display: flex; align-items: center; gap: 8px; margin: 4px 0; }
  .bar-label { width: 90px; flex-shrink: 0; }
  .bar-track { flex: 1; background: #f0f0f0; border-radius: 3px; overflow: hidden; height: 14px; }
  .bar-fill { background: #1D9E75; height: 100%; }
  .bar-value { width: 40px; text-align: right; flex-shrink: 0; }
  .empty { color: #888; font-style: italic; }
`;

export function buildMembersReportHtml(data: MembersReportData): string {
  const maxGrowth = Math.max(1, ...data.growth.map((row) => row.count));

  const statusRows = Object.entries(data.byStatus)
    .map(([status, count]) => `<tr><td>${escapeHtml(status)}</td><td>${count}</td></tr>`)
    .join('');

  const typeRows = Object.entries(data.byType)
    .map(([type, count]) => `<tr><td>${escapeHtml(type)}</td><td>${count}</td></tr>`)
    .join('');

  const growthBars = data.growth
    .map((row) => {
      const widthPercent = Math.round((row.count / maxGrowth) * 100);
      return `<div class="bar-row">
        <span class="bar-label">${escapeHtml(row.month)}</span>
        <span class="bar-track"><span class="bar-fill" style="width: ${widthPercent}%"></span></span>
        <span class="bar-value">${row.count}</span>
      </div>`;
    })
    .join('');

  const expiringRows = data.expiringSoon
    .map(
      (member) =>
        `<tr><td>${escapeHtml(member.fullName)}</td><td>${escapeHtml(member.email)}</td><td>${escapeHtml(member.expiresAt.slice(0, 10))}</td></tr>`,
    )
    .join('');

  return `<!DOCTYPE html>
<html lang="uk">
<head>
  <meta charset="UTF-8" />
  <title>Звіт по членах молодіжного центру</title>
  <style>${REPORT_STYLES}</style>
</head>
<body>
  <h1>Звіт по членах молодіжного центру</h1>
  <p class="summary">Загальна кількість членів: <strong>${data.totalMembers}</strong></p>

  <h2>За статусом</h2>
  <table><thead><tr><th>Статус</th><th>Кількість</th></tr></thead>
    <tbody>${statusRows || '<tr><td colspan="2" class="empty">Немає даних</td></tr>'}</tbody>
  </table>

  <h2>За типом членства</h2>
  <table><thead><tr><th>Тип</th><th>Кількість</th></tr></thead>
    <tbody>${typeRows || '<tr><td colspan="2" class="empty">Немає даних</td></tr>'}</tbody>
  </table>

  <h2>Динаміка зростання (за місяцями)</h2>
  ${growthBars || '<p class="empty">Немає даних</p>'}

  <h2>Членство закінчується протягом 30 днів</h2>
  <table><thead><tr><th>ПІБ</th><th>Email</th><th>Дата закінчення</th></tr></thead>
    <tbody>${expiringRows || '<tr><td colspan="3" class="empty">Немає</td></tr>'}</tbody>
  </table>
</body>
</html>`;
}
