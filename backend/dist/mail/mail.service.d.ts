import { ConfigService } from '@nestjs/config';
interface DeliveryStats {
    attempted: number;
    succeeded: number;
    failed: number;
}
export declare class MailService {
    private readonly configService;
    private readonly logger;
    private readonly transporter;
    private readonly from;
    private readonly stats;
    constructor(configService: ConfigService);
    send(to: string, subject: string, html: string): Promise<void>;
    private isTransientError;
    private sendWithRetry;
    getDeliveryStats(): DeliveryStats;
    sendWelcome(to: string, firstName: string): Promise<void>;
    sendTemporaryPassword(to: string, temporaryPassword: string): Promise<void>;
    sendEventRegistrationConfirmation(to: string, eventTitle: string, status: 'confirmed' | 'waitlist'): Promise<void>;
    sendEventReminder(to: string, eventTitle: string, startDate: Date): Promise<void>;
    sendMembershipExpiryWarning(to: string, daysLeft: number, expiresAt: Date): Promise<void>;
}
export {};
