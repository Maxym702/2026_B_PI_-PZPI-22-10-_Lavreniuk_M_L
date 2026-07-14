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
exports.RegistrationsService = void 0;
const common_1 = require("@nestjs/common");
const client_1 = require("@prisma/client");
const prisma_service_1 = require("../prisma/prisma.service");
const mail_service_1 = require("../mail/mail.service");
const paginate_util_1 = require("../common/utils/paginate.util");
let RegistrationsService = class RegistrationsService {
    constructor(prisma, mailService) {
        this.prisma = prisma;
        this.mailService = mailService;
    }
    async findAll(query) {
        const { page, limit, eventId, memberId, status } = query;
        const where = {
            ...(eventId ? { eventId } : {}),
            ...(memberId ? { memberId } : {}),
            ...(status ? { status } : {}),
        };
        const [items, total] = await Promise.all([
            this.prisma.registration.findMany({
                where,
                skip: (0, paginate_util_1.paginationSkip)(page, limit),
                take: limit,
                orderBy: { registeredAt: 'desc' },
                include: {
                    member: { select: { id: true, firstName: true, lastName: true } },
                    event: { select: { id: true, title: true, startDate: true } },
                },
            }),
            this.prisma.registration.count({ where }),
        ]);
        return { data: items, meta: (0, paginate_util_1.buildPaginationMeta)(total, page, limit) };
    }
    async resolveMemberId(dto, currentUser) {
        if (currentUser.role === client_1.UserRole.member) {
            const ownMember = await this.prisma.member.findUnique({
                where: { userId: currentUser.userId },
            });
            if (!ownMember) {
                throw new common_1.NotFoundException('Профіль члена для цього облікового запису не знайдено');
            }
            return ownMember.id;
        }
        if (!dto.memberId) {
            throw new common_1.BadRequestException('Вкажіть memberId для реєстрації члена на захід');
        }
        return dto.memberId;
    }
    async createWithRetry(dto, currentUser, attempt = 1) {
        try {
            return await this.create(dto, currentUser);
        }
        catch (error) {
            const isSerializationConflict = error instanceof client_1.Prisma.PrismaClientKnownRequestError && error.code === 'P2034';
            if (isSerializationConflict && attempt <= 3) {
                const delay = Math.pow(2, attempt) * 100;
                await new Promise((resolve) => setTimeout(resolve, delay));
                return this.createWithRetry(dto, currentUser, attempt + 1);
            }
            throw error;
        }
    }
    async create(dto, currentUser) {
        const memberId = await this.resolveMemberId(dto, currentUser);
        const result = await this.prisma.$transaction(async (tx) => {
            const event = await tx.event.findUnique({ where: { id: dto.eventId } });
            if (!event) {
                throw new common_1.NotFoundException('Захід не знайдено');
            }
            if (event.status !== client_1.EventStatus.registration_open) {
                throw new common_1.BadRequestException('Реєстрація на цей захід наразі недоступна');
            }
            const member = await tx.member.findUnique({
                where: { id: memberId },
                include: { user: { select: { email: true } } },
            });
            if (!member) {
                throw new common_1.NotFoundException('Члена не знайдено');
            }
            const existing = await tx.registration.findUnique({
                where: { memberId_eventId: { memberId, eventId: dto.eventId } },
            });
            if (existing && existing.status !== client_1.RegistrationStatus.cancelled) {
                throw new common_1.ConflictException('Цей член вже зареєстрований на цей захід');
            }
            const confirmedCount = await tx.registration.count({
                where: { eventId: dto.eventId, status: client_1.RegistrationStatus.confirmed },
            });
            const status = confirmedCount < event.maxParticipants
                ? client_1.RegistrationStatus.confirmed
                : client_1.RegistrationStatus.waitlist;
            const registration = existing
                ? await tx.registration.update({
                    where: { id: existing.id },
                    data: { status, attended: false, registeredAt: new Date() },
                })
                : await tx.registration.create({
                    data: { memberId, eventId: dto.eventId, status },
                });
            await tx.notification.create({
                data: {
                    userId: member.userId,
                    title: 'Реєстрація на захід',
                    message: status === client_1.RegistrationStatus.confirmed
                        ? `Вашу реєстрацію на захід "${event.title}" підтверджено.`
                        : `Вас додано до списку очікування на захід "${event.title}".`,
                    type: 'registration',
                },
            });
            return {
                id: registration.id,
                status: registration.status,
                memberEmail: member.user.email,
                eventTitle: event.title,
            };
        }, {
            isolationLevel: client_1.Prisma.TransactionIsolationLevel.Serializable,
            maxWait: 5000,
            timeout: 10000,
        });
        void this.mailService.sendEventRegistrationConfirmation(result.memberEmail, result.eventTitle, result.status === client_1.RegistrationStatus.confirmed ? 'confirmed' : 'waitlist');
        return result;
    }
    async cancel(id, currentUser) {
        await this.prisma.$transaction(async (tx) => {
            const registration = await tx.registration.findUnique({
                where: { id },
                include: { member: true },
            });
            if (!registration) {
                throw new common_1.NotFoundException('Реєстрацію не знайдено');
            }
            if (currentUser.role === client_1.UserRole.member &&
                registration.member.userId !== currentUser.userId) {
                throw new common_1.ForbiddenException('Ви можете скасувати лише власну реєстрацію');
            }
            if (registration.status === client_1.RegistrationStatus.cancelled) {
                return;
            }
            const wasConfirmed = registration.status === client_1.RegistrationStatus.confirmed;
            await tx.registration.update({
                where: { id },
                data: { status: client_1.RegistrationStatus.cancelled },
            });
            if (wasConfirmed) {
                const nextWaiting = await tx.registration.findFirst({
                    where: { eventId: registration.eventId, status: client_1.RegistrationStatus.waitlist },
                    orderBy: { registeredAt: 'asc' },
                    include: { member: { include: { user: { select: { email: true } } } }, event: true },
                });
                if (nextWaiting) {
                    await tx.registration.update({
                        where: { id: nextWaiting.id },
                        data: { status: client_1.RegistrationStatus.confirmed },
                    });
                    await tx.notification.create({
                        data: {
                            userId: nextWaiting.member.userId,
                            title: 'Місце звільнилося',
                            message: `Вашу реєстрацію на захід "${nextWaiting.event.title}" підтверджено — звільнилося місце.`,
                            type: 'registration',
                        },
                    });
                    void this.mailService.sendEventRegistrationConfirmation(nextWaiting.member.user.email, nextWaiting.event.title, 'confirmed');
                }
            }
        });
    }
    async markAttendance(id, dto) {
        const registration = await this.prisma.registration.findUnique({ where: { id } });
        if (!registration) {
            throw new common_1.NotFoundException('Реєстрацію не знайдено');
        }
        return this.prisma.registration.update({
            where: { id },
            data: { attended: dto.attended },
        });
    }
};
exports.RegistrationsService = RegistrationsService;
exports.RegistrationsService = RegistrationsService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService,
        mail_service_1.MailService])
], RegistrationsService);
//# sourceMappingURL=registrations.service.js.map