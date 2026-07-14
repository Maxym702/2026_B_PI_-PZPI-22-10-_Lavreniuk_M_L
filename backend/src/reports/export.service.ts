import { Injectable } from '@nestjs/common';
import puppeteer from 'puppeteer';

@Injectable()
export class ExportService {
  async generatePdf(html: string): Promise<Buffer> {
    const browser = await puppeteer.launch({
      headless: true,
      args: ['--no-sandbox', '--disable-setuid-sandbox'],
      // In the Docker image PUPPETEER_EXECUTABLE_PATH points at the system Chromium
      // installed via apt; locally (no env var set) Puppeteer falls back to the
      // Chromium it downloads itself.
      executablePath: process.env.PUPPETEER_EXECUTABLE_PATH || undefined,
    });
    const page = await browser.newPage();
    // The installed Puppeteer version's setContent() typing only accepts 'load' | 'domcontentloaded'
    // (unlike page.goto(), it no longer exposes 'networkidle0'); 'load' is the correct wait condition
    // anyway since our report HTML is fully self-contained with no external resources.
    await page.setContent(html, { waitUntil: 'load' });
    const pdf = await page.pdf({
      format: 'A4',
      margin: { top: '20mm', right: '15mm', bottom: '20mm', left: '15mm' },
      printBackground: true,
    });
    await browser.close();
    return Buffer.from(pdf);
  }
}
