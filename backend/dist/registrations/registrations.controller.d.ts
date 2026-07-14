import { RegistrationsService } from './registrations.service';
import { CreateRegistrationDto } from './dto/create-registration.dto';
import { MarkAttendanceDto } from './dto/mark-attendance.dto';
import { QueryRegistrationsDto } from './dto/query-registrations.dto';
import { AuthenticatedUser } from '../common/decorators/current-user.decorator';
export declare class RegistrationsController {
    private readonly registrationsService;
    constructor(registrationsService: RegistrationsService);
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
    create(dto: CreateRegistrationDto, user: AuthenticatedUser): Promise<import("./registrations.service").RegistrationResult>;
    cancel(id: string, user: AuthenticatedUser): Promise<void>;
    markAttendance(id: string, dto: MarkAttendanceDto): Promise<{
        id: string;
        memberId: string;
        eventId: string;
        status: import(".prisma/client").$Enums.RegistrationStatus;
        attended: boolean;
        registeredAt: Date;
    }>;
}
