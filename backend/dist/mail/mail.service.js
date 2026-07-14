"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
var MailService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.MailService = void 0;
const common_1 = require("@nestjs/common");
const config_1 = require("@nestjs/config");
const nodemailer = __importStar(require("nodemailer"));
const RETRY_DELAYS_MS = [0, 2000, 4000];
const TRANSIENT_NODE_CODES = new Set(['ETIMEDOUT', 'ECONNECTION', 'ESOCKET', 'ECONNRESET']);
let MailService = MailService_1 = class MailService {
    constructor(configService) {
        this.configService = configService;
        this.logger = new common_1.Logger(MailService_1.name);
        this.stats = { attempted: 0, succeeded: 0, failed: 0 };
        this.from = this.configService.get('SMTP_FROM', 'Молодіжний центр <no-reply@youthcenter.local>');
        this.transporter = nodemailer.createTransport({
            host: this.configService.get('SMTP_HOST', 'localhost'),
            port: this.configService.get('SMTP_PORT', 587),
            secure: this.configService.get('SMTP_SECURE', 'false') === 'true',
            auth: this.configService.get('SMTP_USER')
                ? {
                    user: this.configService.get('SMTP_USER'),
                    pass: this.configService.get('SMTP_PASSWORD'),
                }
                : undefined,
            connectionTimeout: 5000,
            greetingTimeout: 5000,
            socketTimeout: 5000,
        });
    }
    send(to, subject, html) {
        return this.transporter
            .sendMail({ from: this.from, to, subject, html })
            .then(() => undefined)
            .catch((error) => {
            this.logger.error(`Не вдалося надіслати лист до ${to}: ${error.message}`);
        });
    }
    isTransientError(error) {
        if (error.responseCode) {
            return error.responseCode >= 400 && error.responseCode < 500;
        }
        if (error.code) {
            if (error.code === 'EENVELOPE' || error.code === 'EAUTH' || error.code === 'EMESSAGE') {
                return false;
            }
            return TRANSIENT_NODE_CODES.has(error.code);
        }
        return true;
    }
    async sendWithRetry(to, subject, html, maxAttempts = 3) {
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
            }
            catch (error) {
                const smtpError = error;
                const isLastAttempt = attempt === maxAttempts;
                const shouldRetry = !isLastAttempt && this.isTransientError(smtpError);
                if (!shouldRetry) {
                    this.stats.failed += 1;
                    this.logger.error(`Не вдалося надіслати лист до ${to} (спроба ${attempt}/${maxAttempts}): ${smtpError.message}`);
                    return;
                }
                this.logger.warn(`Тимчасова помилка надсилання листа до ${to} (спроба ${attempt}/${maxAttempts}), повторюємо: ${smtpError.message}`);
            }
        }
    }
    getDeliveryStats() {
        return { ...this.stats };
    }
    async sendWelcome(to, firstName) {
        const systemUrl = this.configService.get('FRONTEND_URL', 'http://localhost:8080');
        await this.sendWithRetry(to, 'Ласкаво просимо до молодіжного центру', `<p>Вітаємо, ${firstName}!</p>
       <p>Ваш обліковий запис успішно створено з роллю <strong>член центру (member)</strong>.</p>
       <p>Ви вже увійшли в систему. Наступного разу заходьте за посиланням:
          <a href="${systemUrl}/login">${systemUrl}/login</a>.</p>`);
    }
    async sendTemporaryPassword(to, temporaryPassword) {
        await this.sendWithRetry(to, 'Ваш обліковий запис у молодіжному центрі', `<p>Вітаємо!</p>
       <p>Для вас створено обліковий запис у системі управління молодіжним центром.</p>
       <p>Тимчасовий пароль: <strong>${temporaryPassword}</strong></p>
       <p>Рекомендуємо змінити пароль одразу після першого входу.</p>`);
    }
    async sendEventRegistrationConfirmation(to, eventTitle, status) {
        const statusText = status === 'confirmed' ? 'підтверджено' : 'додано до списку очікування';
        await this.sendWithRetry(to, `Реєстрація на захід "${eventTitle}"`, `<p>Вашу реєстрацію на захід "<strong>${eventTitle}</strong>" ${statusText}.</p>`);
    }
    async sendEventReminder(to, eventTitle, startDate) {
        await this.sendWithRetry(to, `Нагадування: "${eventTitle}" вже завтра`, `<p>Нагадуємо, що захід "<strong>${eventTitle}</strong>" відбудеться ${startDate.toLocaleString('uk-UA')}.</p>`);
    }
    async sendMembershipExpiryWarning(to, daysLeft, expiresAt) {
        await this.sendWithRetry(to, `Членство закінчується через ${daysLeft} дн.`, `<p>Ваше членство закінчується ${expiresAt.toLocaleDateString('uk-UA')} (через ${daysLeft} дн.).</p>
       <p>Будь ласка, зверніться до адміністрації для продовження членства.</p>`);
    }
};
exports.MailService = MailService;
exports.MailService = MailService = MailService_1 = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [config_1.ConfigService])
], MailService);
//# sourceMappingURL=mail.service.js.map