"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.NotificationsService = void 0;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../prisma/prisma.service");
const mail_service_1 = require("../mail/mail.service");
const paginate_util_1 = require("../common/utils/paginate.util");
let NotificationsService = class NotificationsService {
    constructor(prisma, mailService) {
        this.prisma = prisma;
        this.mailService = mailService;
    }
    async findAllForUser(userId, query) {
        const { page, limit, isRead } = query;
        const where = {
            userId,
            ...(isRead !== undefined ? { isRead } : {}),
        };
        const [items, total] = await Promise.all([
            this.prisma.notification.findMany({
                where,
                skip: (0, paginate_util_1.paginationSkip)(page, limit),
                take: limit,
                orderBy: { sentAt: 'desc' },
            }),
            this.prisma.notification.count({ where }),
        ]);
        return { data: items, meta: (0, paginate_util_1.buildPaginationMeta)(total, page, limit) };
    }
    async markRead(id, userId) {
        const notification = await this.prisma.notification.findUnique({ where: { id } });
        if (!notification) {
            throw new common_1.NotFoundException('Сповіщення не знайдено');
        }
        if (notification.userId !== userId) {
            throw new common_1.ForbiddenException('Це не ваше сповіщення');
        }
        return this.prisma.notification.update({ where: { id }, data: { isRead: true } });
    }
    async markAllRead(userId) {
        await this.prisma.notification.updateMany({
            where: { userId, isRead: false },
            data: { isRead: true },
        });
    }
    async remove(id, userId) {
        const notification = await this.prisma.notification.findUnique({ where: { id } });
        if (!notification) {
            throw new common_1.NotFoundException('Сповіщення не знайдено');
        }
        if (notification.userId !== userId) {
            throw new common_1.ForbiddenException('Це не ваше сповіщення');
        }
        await this.prisma.notification.delete({ where: { id } });
    }
    async sendInChunks(items, handler, chunkSize = 10, delayMs = 1000) {
        for (let i = 0; i < items.length; i += chunkSize) {
            const chunk = items.slice(i, i + chunkSize);
            await Promise.all(chunk.map(handler));
            if (i + chunkSize < items.length) {
                await new Promise((resolve) => setTimeout(resolve, delayMs));
            }
        }
    }
    async sendToGroup(dto) {
        const users = await this.prisma.user.findMany({
            where: {
                isActive: true,
                ...(dto.targetRole ? { role: dto.targetRole } : {}),
                ...(dto.userIds ? { id: { in: dto.userIds } } : {}),
            },
            select: { id: true, email: true },
        });
        await this.prisma.notification.createMany({
            data: users.map((user) => ({
                userId: user.id,
                title: dto.title,
                message: dto.message,
                type: dto.type,
            })),
        });
        void this.sendInChunks(users, (user) => this.mailService.send(user.email, dto.title, `<p>${dto.message}</p>`));
        return { sentCount: users.length, emailsQueued: users.length };
    }
};
exports.NotificationsService = NotificationsService;
exports.NotificationsService = NotificationsService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService,
        mail_service_1.MailService])
], NotificationsService);
//# sourceMappingURL=notifications.service.js.map