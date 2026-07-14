import { PrismaService } from '../prisma/prisma.service';
import { MailService } from '../mail/mail.service';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { UpdateMeDto } from './dto/update-me.dto';
import { UserEntity } from './entities/user.entity';
import { PaginationQueryDto } from '../common/dto/pagination-query.dto';
export declare class UsersService {
    private readonly prisma;
    private readonly mailService;
    constructor(prisma: PrismaService, mailService: MailService);
    findAll(query: PaginationQueryDto): Promise<{
        data: UserEntity[];
        meta: import("../common/utils/paginate.util").PaginationMeta;
    }>;
    findOne(id: string): Promise<UserEntity>;
    findMe(id: string): Promise<UserEntity>;
    create(dto: CreateUserDto): Promise<UserEntity>;
    update(id: string, dto: UpdateUserDto): Promise<UserEntity>;
    updateMe(id: string, dto: UpdateMeDto): Promise<UserEntity>;
    deactivate(id: string): Promise<void>;
}
