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
var NotificationsSchedulerService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.NotificationsSchedulerService = void 0;
const common_1 = require("@nestjs/common");
const schedule_1 = require("@nestjs/schedule");
const client_1 = require("@prisma/client");
const prisma_service_1 = require("../prisma/prisma.service");
const mail_service_1 = require("../mail/mail.service");
function startOfDayOffset(days) {
    const date = new Date();
    date.setHours(0, 0, 0, 0);
    date.setDate(date.getDate() + days);
    return date;
}
let NotificationsSchedulerService = NotificationsSchedulerService_1 = class NotificationsSchedulerService {
    constructor(prisma, mailService) {
        this.prisma = prisma;
        this.mailService = mailService;
        this.logger = new common_1.Logger(NotificationsSchedulerService_1.name);
    }
    async expireOverdueMemberships() {
        const now = new Date();
        const overdue = await this.prisma.member.findMany({
            where: {
                status: { not: client_1.MemberStatus.expired },
                expiresAt: { lt: now },
            },
            include: { user: true },
        });
        for (const member of overdue) {
            await this.prisma.member.update({
                where: { id: member.id },
                data: { status: client_1.MemberStatus.expired },
            });
            await this.prisma.notification.create({
                data: {
                    userId: member.userId,
                    title: 'Членство закінчилося',
                    message: `Термін дії вашого членства закінчився ${member.expiresAt?.toLocaleDateString('uk-UA')}.`,
                    type: 'membership',
                },
            });
        }
        if (overdue.length > 0) {
            this.logger.log(`Позначено ${overdue.length} членство(а) як прострочені`);
        }
    }
    async warnUpcomingMembershipExpiry() {
        for (const daysLeft of [30, 7]) {
            const rangeStart = startOfDayOffset(daysLeft);
            const rangeEnd = startOfDayOffset(daysLeft + 1);
            const expiringMembers = await this.prisma.member.findMany({
                where: {
                    status: client_1.MemberStatus.active,
                    expiresAt: { gte: rangeStart, lt: rangeEnd },
                },
                include: { user: true },
            });
            for (const member of expiringMembers) {
                if (!member.expiresAt)
                    continue;
                await this.prisma.notification.create({
                    data: {
                        userId: member.userId,
                        title: `Членство закінчується через ${daysLeft} дн.`,
                        message: `Ваше членство закінчується ${member.expiresAt.toLocaleDateString('uk-UA')}.`,
                        type: 'membership',
                    },
                });
                await this.mailService.sendMembershipExpiryWarning(member.user.email, daysLeft, member.expiresAt);
            }
        }
    }
    async sendUpcomingEventReminders() {
        const now = new Date();
        const windowStart = new Date(now.getTime() + 24 * 60 * 60 * 1000);
        const windowEnd = new Date(now.getTime() + 25 * 60 * 60 * 1000);
        const upcomingEvents = await this.prisma.event.findMany({
            where: {
                startDate: { gte: windowStart, lt: windowEnd },
                status: { in: ['registration_open', 'registration_closed', 'published'] },
            },
        });
        for (const event of upcomingEvents) {
            const confirmedRegistrations = await this.prisma.registration.findMany({
                where: { eventId: event.id, status: client_1.RegistrationStatus.confirmed },
                include: { member: { include: { user: true } } },
            });
            for (const registration of confirmedRegistrations) {
                await this.prisma.notification.create({
                    data: {
                        userId: registration.member.userId,
                        title: 'Нагадування про захід',
                        message: `Захід "${event.title}" відбудеться завтра, ${event.startDate.toLocaleString('uk-UA')}.`,
                        type: 'reminder',
                    },
                });
                await this.mailService.sendEventReminder(registration.member.user.email, event.title, event.startDate);
            }
        }
    }
};
exports.NotificationsSchedulerService = NotificationsSchedulerService;
__decorate([
    (0, schedule_1.Cron)(schedule_1.CronExpression.EVERY_DAY_AT_MIDNIGHT),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Promise)
], NotificationsSchedulerService.prototype, "expireOverdueMemberships", null);
__decorate([
    (0, schedule_1.Cron)(schedule_1.CronExpression.EVERY_DAY_AT_1AM),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Promise)
], NotificationsSchedulerService.prototype, "warnUpcomingMembershipExpiry", null);
__decorate([
    (0, schedule_1.Cron)(schedule_1.CronExpression.EVERY_HOUR),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Promise)
], NotificationsSchedulerService.prototype, "sendUpcomingEventReminders", null);
exports.NotificationsSchedulerService = NotificationsSchedulerService = NotificationsSchedulerService_1 = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService,
        mail_service_1.MailService])
], NotificationsSchedulerService);
//# sourceMappingURL=notifications-scheduler.service.js.map