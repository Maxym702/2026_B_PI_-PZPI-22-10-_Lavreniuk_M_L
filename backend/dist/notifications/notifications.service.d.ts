import { PrismaService } from '../prisma/prisma.service';
import { MailService } from '../mail/mail.service';
import { SendNotificationDto } from './dto/send-notification.dto';
import { QueryNotificationsDto } from './dto/query-notifications.dto';
export declare class NotificationsService {
    private readonly prisma;
    private readonly mailService;
    constructor(prisma: PrismaService, mailService: MailService);
    findAllForUser(userId: string, query: QueryNotificationsDto): Promise<{
        data: {
            id: string;
            userId: string;
            title: string;
            message: string;
            type: import(".prisma/client").$Enums.NotificationType;
            isRead: boolean;
            sentAt: Date;
        }[];
        meta: import("../common/utils/paginate.util").PaginationMeta;
    }>;
    markRead(id: string, userId: string): Promise<{
        id: string;
        userId: string;
        title: string;
        message: string;
        type: import(".prisma/client").$Enums.NotificationType;
        isRead: boolean;
        sentAt: Date;
    }>;
    markAllRead(userId: string): Promise<void>;
    remove(id: string, userId: string): Promise<void>;
    private sendInChunks;
    sendToGroup(dto: SendNotificationDto): Promise<{
        sentCount: number;
        emailsQueued: number;
    }>;
}
