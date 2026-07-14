import { RegistrationStatus } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { MailService } from '../mail/mail.service';
import { CreateRegistrationDto } from './dto/create-registration.dto';
import { MarkAttendanceDto } from './dto/mark-attendance.dto';
import { QueryRegistrationsDto } from './dto/query-registrations.dto';
import { AuthenticatedUser } from '../common/decorators/current-user.decorator';
export interface RegistrationResult {
    id: string;
    status: RegistrationStatus;
    memberEmail: string;
    eventTitle: string;
}
export declare class RegistrationsService {
    private readonly prisma;
    private readonly mailService;
    constructor(prisma: PrismaService, mailService: MailService);
    findAll(query: QueryRegistrationsDto): Promise<{
        data: ({
            member: {
                id: string;
                firstName: string;
                lastName: string;
            };
            event: {
                id: string;
                title: string;
                startDate: Date;
            };
        } & {
            id: string;
            memberId: string;
            eventId: string;
            status: import(".prisma/client").$Enums.RegistrationStatus;
            attended: boolean;
            registeredAt: Date;
        })[];
        meta: import("../common/utils/paginate.util").PaginationMeta;
    }>;
    private resolveMemberId;
    createWithRetry(dto: CreateRegistrationDto, currentUser: AuthenticatedUser, attempt?: number): Promise<RegistrationResult>;
    create(dto: CreateRegistrationDto, currentUser: AuthenticatedUser): Promise<RegistrationResult>;
    cancel(id: string, currentUser: AuthenticatedUser): Promise<void>;
    markAttendance(id: string, dto: MarkAttendanceDto): Promise<{
        id: string;
        memberId: string;
        eventId: string;
        status: import(".prisma/client").$Enums.RegistrationStatus;
        attended: boolean;
        registeredAt: Date;
    }>;
}
