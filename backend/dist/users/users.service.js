"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.UsersService = void 0;
const common_1 = require("@nestjs/common");
const bcrypt = __importStar(require("bcrypt"));
const prisma_service_1 = require("../prisma/prisma.service");
const mail_service_1 = require("../mail/mail.service");
const user_entity_1 = require("./entities/user.entity");
const paginate_util_1 = require("../common/utils/paginate.util");
const generate_password_util_1 = require("../common/utils/generate-password.util");
const BCRYPT_ROUNDS = 12;
let UsersService = class UsersService {
    constructor(prisma, mailService) {
        this.prisma = prisma;
        this.mailService = mailService;
    }
    async findAll(query) {
        const { page, limit } = query;
        const [items, total] = await Promise.all([
            this.prisma.user.findMany({
                skip: (0, paginate_util_1.paginationSkip)(page, limit),
                take: limit,
                orderBy: { createdAt: 'desc' },
            }),
            this.prisma.user.count(),
        ]);
        return {
            data: items.map((user) => new user_entity_1.UserEntity(user)),
            meta: (0, paginate_util_1.buildPaginationMeta)(total, page, limit),
        };
    }
    async findOne(id) {
        const user = await this.prisma.user.findUnique({ where: { id } });
        if (!user) {
            throw new common_1.NotFoundException('Користувача не знайдено');
        }
        return new user_entity_1.UserEntity(user);
    }
    async findMe(id) {
        return this.findOne(id);
    }
    async create(dto) {
        const existing = await this.prisma.user.findUnique({ where: { email: dto.email } });
        if (existing) {
            throw new common_1.ConflictException('Користувач з таким email вже існує');
        }
        const temporaryPassword = (0, generate_password_util_1.generateTemporaryPassword)();
        const passwordHash = await bcrypt.hash(temporaryPassword, BCRYPT_ROUNDS);
        const user = await this.prisma.user.create({
            data: {
                email: dto.email,
                role: dto.role,
                passwordHash,
            },
        });
        void this.mailService.sendTemporaryPassword(user.email, temporaryPassword);
        return new user_entity_1.UserEntity(user);
    }
    async update(id, dto) {
        await this.findOne(id);
        if (dto.email) {
            const existing = await this.prisma.user.findUnique({ where: { email: dto.email } });
            if (existing && existing.id !== id) {
                throw new common_1.ConflictException('Користувач з таким email вже існує');
            }
        }
        const user = await this.prisma.user.update({
            where: { id },
            data: {
                email: dto.email,
                role: dto.role,
                isActive: dto.isActive,
            },
        });
        return new user_entity_1.UserEntity(user);
    }
    async updateMe(id, dto) {
        const user = await this.prisma.user.findUnique({ where: { id } });
        if (!user) {
            throw new common_1.NotFoundException('Користувача не знайдено');
        }
        const data = {};
        if (dto.email) {
            const existing = await this.prisma.user.findUnique({ where: { email: dto.email } });
            if (existing && existing.id !== id) {
                throw new common_1.ConflictException('Користувач з таким email вже існує');
            }
            data.email = dto.email;
        }
        if (dto.newPassword) {
            if (!dto.currentPassword) {
                throw new common_1.BadRequestException('Вкажіть поточний пароль для його зміни');
            }
            const matches = await bcrypt.compare(dto.currentPassword, user.passwordHash);
            if (!matches) {
                throw new common_1.UnauthorizedException('Поточний пароль невірний');
            }
            data.passwordHash = await bcrypt.hash(dto.newPassword, BCRYPT_ROUNDS);
        }
        const updated = await this.prisma.user.update({ where: { id }, data });
        return new user_entity_1.UserEntity(updated);
    }
    async deactivate(id) {
        await this.findOne(id);
        await this.prisma.user.update({ where: { id }, data: { isActive: false } });
    }
};
exports.UsersService = UsersService;
exports.UsersService = UsersService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService,
        mail_service_1.MailService])
], UsersService);
//# sourceMappingURL=users.service.js.map