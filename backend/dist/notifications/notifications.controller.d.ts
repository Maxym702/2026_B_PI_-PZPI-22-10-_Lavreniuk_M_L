import { NotificationsService } from './notifications.service';
import { SendNotificationDto } from './dto/send-notification.dto';
import { QueryNotificationsDto } from './dto/query-notifications.dto';
export declare class NotificationsController {
    private readonly notificationsService;
    constructor(notificationsService: NotificationsService);
    findAll(userId: string, query: QueryNotificationsDto): Promise<{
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
    markAllRead(userId: string): Promise<void>;
    markRead(id: string, userId: string): Promise<{
        id: string;
        userId: string;
        title: string;
        message: string;
        type: import(".prisma/client").$Enums.NotificationType;
        isRead: boolean;
        sentAt: Date;
    }>;
    sendToGroup(dto: SendNotificationDto): Promise<{
        sentCount: number;
        emailsQueued: number;
    }>;
    remove(id: string, userId: string): Promise<void>;
}
