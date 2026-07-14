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
exports.AuthService = void 0;
const common_1 = require("@nestjs/common");
const config_1 = require("@nestjs/config");
const jwt_1 = require("@nestjs/jwt");
const crypto_1 = require("crypto");
const bcrypt = __importStar(require("bcrypt"));
const client_1 = require("@prisma/client");
const prisma_service_1 = require("../prisma/prisma.service");
const mail_service_1 = require("../mail/mail.service");
const BCRYPT_ROUNDS = 12;
let AuthService = class AuthService {
    constructor(prisma, jwtService, configService, mailService) {
        this.prisma = prisma;
        this.jwtService = jwtService;
        this.configService = configService;
        this.mailService = mailService;
    }
    hashToken(token) {
        return (0, crypto_1.createHash)('sha256').update(token).digest('hex');
    }
    async issueTokens(userId, email, role) {
        const accessPayload = { sub: userId, email, role: role };
        const accessToken = await this.jwtService.signAsync(accessPayload, {
            secret: this.configService.getOrThrow('JWT_SECRET'),
            expiresIn: this.configService.get('JWT_EXPIRES_IN', '15m'),
        });
        const jti = (0, crypto_1.randomUUID)();
        const refreshExpiresIn = this.configService.get('JWT_REFRESH_EXPIRES_IN', '30d');
        const refreshPayload = { sub: userId, jti };
        const refreshToken = await this.jwtService.signAsync(refreshPayload, {
            secret: this.configService.getOrThrow('JWT_REFRESH_SECRET'),
            expiresIn: refreshExpiresIn,
        });
        const expiresAt = new Date();
        expiresAt.setDate(expiresAt.getDate() + this.parseDaysFromDuration(refreshExpiresIn));
        await this.prisma.refreshToken.create({
            data: {
                id: jti,
                userId,
                tokenHash: this.hashToken(refreshToken),
                expiresAt,
            },
        });
        return { accessToken, refreshToken };
    }
    parseDaysFromDuration(duration) {
        const match = /^(\d+)d$/.exec(duration);
        return match ? Number(match[1]) : 30;
    }
    async register(dto) {
        const existing = await this.prisma.user.findUnique({ where: { email: dto.email } });
        if (existing) {
            throw new common_1.ConflictException('Користувач з таким email вже існує');
        }
        const passwordHash = await bcrypt.hash(dto.password, BCRYPT_ROUNDS);
        const joinedAt = new Date();
        const expiresAt = new Date(joinedAt);
        expiresAt.setFullYear(expiresAt.getFullYear() + 1);
        const user = await this.prisma.$transaction(async (tx) => {
            const createdUser = await tx.user.create({
                data: {
                    email: dto.email,
                    passwordHash,
                    role: client_1.UserRole.member,
                },
            });
            await tx.member.create({
                data: {
                    userId: createdUser.id,
                    firstName: dto.firstName,
                    lastName: dto.lastName,
                    phone: dto.phone,
                    birthDate: dto.birthDate ? new Date(dto.birthDate) : null,
                    membershipType: client_1.MembershipType.standard,
                    status: client_1.MemberStatus.active,
                    joinedAt,
                    expiresAt,
                },
            });
            return createdUser;
        });
        void this.mailService.sendWelcome(user.email, dto.firstName);
        const tokens = await this.issueTokens(user.id, user.email, user.role);
        return {
            ...tokens,
            user: { id: user.id, email: user.email, role: user.role },
        };
    }
    async login(email, password) {
        const user = await this.prisma.user.findUnique({ where: { email } });
        if (!user || !user.isActive) {
            throw new common_1.UnauthorizedException('Невірний email або пароль');
        }
        const passwordMatches = await bcrypt.compare(password, user.passwordHash);
        if (!passwordMatches) {
            throw new common_1.UnauthorizedException('Невірний email або пароль');
        }
        const tokens = await this.issueTokens(user.id, user.email, user.role);
        return {
            ...tokens,
            user: { id: user.id, email: user.email, role: user.role },
        };
    }
    async refresh(refreshToken) {
        let payload;
        try {
            payload = await this.jwtService.verifyAsync(refreshToken, {
                secret: this.configService.getOrThrow('JWT_REFRESH_SECRET'),
            });
        }
        catch {
            throw new common_1.UnauthorizedException('Недійсний токен оновлення');
        }
        const stored = await this.prisma.refreshToken.findUnique({ where: { id: payload.jti } });
        if (!stored ||
            stored.revoked ||
            stored.expiresAt < new Date() ||
            stored.tokenHash !== this.hashToken(refreshToken)) {
            throw new common_1.UnauthorizedException('Недійсний токен оновлення');
        }
        const user = await this.prisma.user.findUnique({ where: { id: payload.sub } });
        if (!user || !user.isActive) {
            throw new common_1.UnauthorizedException('Обліковий запис недоступний');
        }
        await this.prisma.refreshToken.update({
            where: { id: stored.id },
            data: { revoked: true },
        });
        return this.issueTokens(user.id, user.email, user.role);
    }
    async logout(refreshToken) {
        let payload;
        try {
            payload = await this.jwtService.verifyAsync(refreshToken, {
                secret: this.configService.getOrThrow('JWT_REFRESH_SECRET'),
            });
        }
        catch {
            return;
        }
        await this.prisma.refreshToken.updateMany({
            where: { id: payload.jti, userId: payload.sub },
            data: { revoked: true },
        });
    }
};
exports.AuthService = AuthService;
exports.AuthService = AuthService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService,
        jwt_1.JwtService,
        config_1.ConfigService,
        mail_service_1.MailService])
], AuthService);
//# sourceMappingURL=auth.service.js.map