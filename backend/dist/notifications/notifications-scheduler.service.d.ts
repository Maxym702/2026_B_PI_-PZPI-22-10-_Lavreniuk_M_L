import { PrismaService } from '../prisma/prisma.service';
import { MailService } from '../mail/mail.service';
export declare class NotificationsSchedulerService {
    private readonly prisma;
    private readonly mailService;
    private readonly logger;
    constructor(prisma: PrismaService, mailService: MailService);
    expireOverdueMemberships(): Promise<void>;
    warnUpcomingMembershipExpiry(): Promise<void>;
    sendUpcomingEventReminders(): Promise<void>;
}
