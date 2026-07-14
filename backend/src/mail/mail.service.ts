import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as nodemailer from 'nodemailer';
import type { Transporter } from 'nodemailer';

interface DeliveryStats {
  attempted: number;
  succeeded: number;
  failed: number;
}

/** Errors nodemailer/SMTP surface — `code` is a Node-level socket/protocol code, `responseCode` is the SMTP status. */
interface SmtpError extends Error {
  code?: string;
  responseCode?: number;
}

const RETRY_DELAYS_MS = [0, 2000, 4000];

/** Node-level codes that indicate a transport/connection problem worth retrying. */
const TRANSIENT_NODE_CODES = new Set(['ETIMEDOUT', 'ECONNECTION', 'ESOCKET', 'ECONNRESET']);

@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);
  private readonly transporter: Transporter;
  private readonly from: string;
  private readonly stats: DeliveryStats = { attempted: 0, succeeded: 0, failed: 0 };

  constructor(private readonly configService: ConfigService) {
    this.from = this.configService.get<string>('SMTP_FROM', 'Молодіжний центр <no-reply@youthcenter.local>');
    this.transporter = nodemailer.createTransport({
      host: this.configService.get<string>('SMTP_HOST', 'localhost'),
      port: this.configService.get<number>('SMTP_PORT', 587),
      secure: this.configService.get<string>('SMTP_SECURE', 'false') === 'true',
      auth: this.configService.get('SMTP_USER')
        ? {
            user: this.configService.get<string>('SMTP_USER'),
            pass: this.configService.get<string>('SMTP_PASSWORD'),
          }
        : undefined,
      connectionTimeout: 5000,
      greetingTimeout: 5000,
      socketTimeout: 5000,
    });
  }

  /**
   * Fire-and-forget: email delivery must never block the HTTP response
   * (API responses are required to stay under 2s regardless of SMTP availability).
   */
  send(to: string, subject: string, html: string): Promise<void> {
    return this.transporter
      .sendMail({ from: this.from, to, subject, html })
      .then(() => undefined)
      .catch((error: Error) => {
        this.logger.error(`Не вдалося надіслати лист до ${to}: ${error.message}`);
      });
  }

  /**
   * A 5xx SMTP response (mailbox doesn't exist, domain rejects mail, etc.) or a bad-envelope/
   * bad-auth error will never succeed no matter how many times we retry — only connection-level
   * hiccups and 4xx "try again later" responses are worth retrying.
   */
  private isTransientError(error: SmtpError): boolean {
    if (error.responseCode) {
      return error.responseCode >= 400 && error.responseCode < 500;
    }
    if (error.code) {
      if (error.code === 'EENVELOPE' || error.code === 'EAUTH' || error.code === 'EMESSAGE') {
        return false;
      }
      return TRANSIENT_NODE_CODES.has(error.code);
    }
    // Unknown shape — assume it might be transient rather than silently swallowing it after one try.
    return true;
  }

  /**
   * Sends with up to `maxAttempts` tries, waiting 2s then 4s between retries. Only retries
   * transient failures; a permanent failure (invalid address, auth) is logged immediately
   * without wasting time on retries that cannot succeed. Never throws — callers already treat
   * mail delivery as fire-and-forget.
   */
  private async sendWithRetry(
    to: string,
    subject: string,
    html: string,
    maxAttempts = 3,
  ): Promise<void> {
    this.stats.attempted += 1;

    for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
      const delay = RETRY_DELAYS_MS[attempt - 1] ?? RETRY_DELAYS_MS[RETRY_DELAYS_MS.length - 1];
      if (delay > 0) {
        await new Promise((resolve) => setTimeout(resolve, delay));
      }

      try {
        await this.transporter.sendMail({ from: this.from, to, subject, html });
        this.stats.succeeded += 1;
        return;
      } catch (error) {
        const smtpError = error as SmtpError;
        const isLastAttempt = attempt === maxAttempts;
        const shouldRetry = !isLastAttempt && this.isTransientError(smtpError);

        if (!shouldRetry) {
          this.stats.failed += 1;
          this.logger.error(
            `Не вдалося надіслати лист до ${to} (спроба ${attempt}/${maxAttempts}): ${smtpError.message}`,
          );
          return;
        }

        this.logger.warn(
          `Тимчасова помилка надсилання листа до ${to} (спроба ${attempt}/${maxAttempts}), повторюємо: ${smtpError.message}`,
        );
      }
    }
  }

  getDeliveryStats(): DeliveryStats {
    return { ...this.stats };
  }

  async sendWelcome(to: string, firstName: string): Promise<void> {
    const systemUrl = this.configService.get<string>('FRONTEND_URL', 'http://localhost:8080');
    await this.sendWithRetry(
      to,
      'Ласкаво просимо до молодіжного центру',
      `<p>Вітаємо, ${firstName}!</p>
       <p>Ваш обліковий запис успішно створено з роллю <strong>член центру (member)</strong>.</p>
       <p>Ви вже увійшли в систему. Наступного разу заходьте за посиланням:
          <a href="${systemUrl}/login">${systemUrl}/login</a>.</p>`,
    );
  }

  async sendTemporaryPassword(to: string, temporaryPassword: string): Promise<void> {
    await this.sendWithRetry(
      to,
      'Ваш обліковий запис у молодіжному центрі',
      `<p>Вітаємо!</p>
       <p>Для вас створено обліковий запис у системі управління молодіжним центром.</p>
       <p>Тимчасовий пароль: <strong>${temporaryPassword}</strong></p>
       <p>Рекомендуємо змінити пароль одразу після першого входу.</p>`,
    );
  }

  async sendEventRegistrationConfirmation(
    to: string,
    eventTitle: string,
    status: 'confirmed' | 'waitlist',
  ): Promise<void> {
    const statusText = status === 'confirmed' ? 'підтверджено' : 'додано до списку очікування';
    await this.sendWithRetry(
      to,
      `Реєстрація на захід "${eventTitle}"`,
      `<p>Вашу реєстрацію на захід "<strong>${eventTitle}</strong>" ${statusText}.</p>`,
    );
  }

  async sendEventReminder(to: string, eventTitle: string, startDate: Date): Promise<void> {
    await this.sendWithRetry(
      to,
      `Нагадування: "${eventTitle}" вже завтра`,
      `<p>Нагадуємо, що захід "<strong>${eventTitle}</strong>" відбудеться ${startDate.toLocaleString('uk-UA')}.</p>`,
    );
  }

  async sendMembershipExpiryWarning(to: string, daysLeft: number, expiresAt: Date): Promise<void> {
    await this.sendWithRetry(
      to,
      `Членство закінчується через ${daysLeft} дн.`,
      `<p>Ваше членство закінчується ${expiresAt.toLocaleDateString('uk-UA')} (через ${daysLeft} дн.).</p>
       <p>Будь ласка, зверніться до адміністрації для продовження членства.</p>`,
    );
  }
}
