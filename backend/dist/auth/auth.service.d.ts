import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { PrismaService } from '../prisma/prisma.service';
import { MailService } from '../mail/mail.service';
import { RegisterDto } from './dto/register.dto';
export interface AuthTokens {
    accessToken: string;
    refreshToken: string;
}
export interface LoginResult extends AuthTokens {
    user: {
        id: string;
        email: string;
        role: string;
    };
}
export declare class AuthService {
    private readonly prisma;
    private readonly jwtService;
    private readonly configService;
    private readonly mailService;
    constructor(prisma: PrismaService, jwtService: JwtService, configService: ConfigService, mailService: MailService);
    private hashToken;
    private issueTokens;
    private parseDaysFromDuration;
    register(dto: RegisterDto): Promise<LoginResult>;
    login(email: string, password: string): Promise<LoginResult>;
    refresh(refreshToken: string): Promise<AuthTokens>;
    logout(refreshToken: string): Promise<void>;
}
