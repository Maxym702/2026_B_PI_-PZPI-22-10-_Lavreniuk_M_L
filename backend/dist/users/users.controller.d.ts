import { UsersService } from './users.service';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { UpdateMeDto } from './dto/update-me.dto';
import { PaginationQueryDto } from '../common/dto/pagination-query.dto';
export declare class UsersController {
    private readonly usersService;
    constructor(usersService: UsersService);
    getMe(userId: string): Promise<import("./entities/user.entity").UserEntity>;
    updateMe(userId: string, dto: UpdateMeDto): Promise<import("./entities/user.entity").UserEntity>;
    findAll(query: PaginationQueryDto): Promise<{
        data: import("./entities/user.entity").UserEntity[];
        meta: import("../common/utils/paginate.util").PaginationMeta;
    }>;
    findOne(id: string): Promise<import("./entities/user.entity").UserEntity>;
    create(dto: CreateUserDto): Promise<import("./entities/user.entity").UserEntity>;
    update(id: string, dto: UpdateUserDto): Promise<import("./entities/user.entity").UserEntity>;
    remove(id: string): Promise<void>;
}
