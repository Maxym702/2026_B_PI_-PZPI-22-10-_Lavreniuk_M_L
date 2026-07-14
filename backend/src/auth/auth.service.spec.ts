import { Test } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { ConflictException, UnauthorizedException } from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import { AuthService } from './auth.service';
import { PrismaService } from '../prisma/prisma.service';
import { MailService } from '../mail/mail.service';

describe('AuthService', () => {
  let service: AuthService;
  let prisma: {
    user: { findUnique: jest.Mock };
    refreshToken: { create: jest.Mock; findUnique: jest.Mock; update: jest.Mock; updateMany: jest.Mock };
    $transaction: jest.Mock;
  };
  let jwtService: { signAsync: jest.Mock; verifyAsync: jest.Mock };
  let mailService: { sendWelcome: jest.Mock };

  beforeEach(async () => {
    prisma = {
      user: { findUnique: jest.fn() },
      refreshToken: {
        create: jest.fn(),
        findUnique: jest.fn(),
        update: jest.fn(),
        updateMany: jest.fn(),
      },
      $transaction: jest.fn(),
    };
    jwtService = {
      signAsync: jest.fn().mockResolvedValue('signed.jwt.token'),
      verifyAsync: jest.fn(),
    };
    mailService = { sendWelcome: jest.fn().mockResolvedValue(undefined) };

    const moduleRef = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: PrismaService, useValue: prisma },
        { provide: JwtService, useValue: jwtService },
        {
          provide: ConfigService,
          useValue: {
            getOrThrow: (key: string) => `value-${key}`,
            get: (_key: string, fallback?: string) => fallback,
          },
        },
        { provide: MailService, useValue: mailService },
      ],
    }).compile();

    service = moduleRef.get(AuthService);
  });

  describe('login', () => {
    it('throws UnauthorizedException when user does not exist', async () => {
      prisma.user.findUnique.mockResolvedValue(null);

      await expect(service.login('missing@example.com', 'password')).rejects.toBeInstanceOf(
        UnauthorizedException,
      );
    });

    it('throws UnauthorizedException when user is inactive', async () => {
      prisma.user.findUnique.mockResolvedValue({
        id: 'u1',
        email: 'a@a.com',
        passwordHash: await bcrypt.hash('correct-password', 12),
        role: 'member',
        isActive: false,
      });

      await expect(service.login('a@a.com', 'correct-password')).rejects.toBeInstanceOf(
        UnauthorizedException,
      );
    });

    it('throws UnauthorizedException when password does not match', async () => {
      prisma.user.findUnique.mockResolvedValue({
        id: 'u1',
        email: 'a@a.com',
        passwordHash: await bcrypt.hash('correct-password', 12),
        role: 'member',
        isActive: true,
      });

      await expect(service.login('a@a.com', 'wrong-password')).rejects.toBeInstanceOf(
        UnauthorizedException,
      );
    });

    it('returns tokens and sanitized user on successful login', async () => {
      prisma.user.findUnique.mockResolvedValue({
        id: 'u1',
        email: 'a@a.com',
        passwordHash: await bcrypt.hash('correct-password', 12),
        role: 'admin',
        isActive: true,
      });
      prisma.refreshToken.create.mockResolvedValue({});

      const result = await service.login('a@a.com', 'correct-password');

      expect(result.accessToken).toBe('signed.jwt.token');
      expect(result.refreshToken).toBe('signed.jwt.token');
      expect(result.user).toEqual({ id: 'u1', email: 'a@a.com', role: 'admin' });
      expect(prisma.refreshToken.create).toHaveBeenCalledTimes(1);
    });
  });

  describe('register', () => {
    const dto = {
      email: 'newmember@example.com',
      password: 'StrongPass123',
      firstName: 'Іван',
      lastName: 'Петренко',
      phone: '+380671234567',
      birthDate: '2000-05-15',
    };

    function mockTransactionCreatingUser(userId = 'new-user-1') {
      const tx = {
        user: { create: jest.fn().mockResolvedValue({ id: userId, email: dto.email, role: 'member' }) },
        member: { create: jest.fn().mockResolvedValue({ id: 'member-1' }) },
      };
      prisma.$transaction.mockImplementation((cb) => cb(tx));
      return tx;
    }

    it('throws ConflictException when a user with this email already exists', async () => {
      prisma.user.findUnique.mockResolvedValue({ id: 'existing', email: dto.email });

      await expect(service.register(dto)).rejects.toBeInstanceOf(ConflictException);
      expect(prisma.$transaction).not.toHaveBeenCalled();
    });

    it('creates the user with the member role and a linked, active, standard-membership profile', async () => {
      prisma.user.findUnique.mockResolvedValue(null);
      prisma.refreshToken.create.mockResolvedValue({});
      const tx = mockTransactionCreatingUser();

      await service.register(dto);

      expect(tx.user.create).toHaveBeenCalledWith({
        data: expect.objectContaining({ email: dto.email, role: 'member' }),
      });
      expect(tx.member.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          userId: 'new-user-1',
          firstName: dto.firstName,
          lastName: dto.lastName,
          phone: dto.phone,
          membershipType: 'standard',
          status: 'active',
        }),
      });
    });

    it('sets expiresAt to one year after joinedAt', async () => {
      prisma.user.findUnique.mockResolvedValue(null);
      prisma.refreshToken.create.mockResolvedValue({});
      const tx = mockTransactionCreatingUser();

      await service.register(dto);

      const memberData = tx.member.create.mock.calls[0][0].data;
      const joinedAt: Date = memberData.joinedAt;
      const expiresAt: Date = memberData.expiresAt;
      expect(expiresAt.getFullYear()).toBe(joinedAt.getFullYear() + 1);
    });

    it('hashes the password before storing it (never stores it in plain text)', async () => {
      prisma.user.findUnique.mockResolvedValue(null);
      prisma.refreshToken.create.mockResolvedValue({});
      const tx = mockTransactionCreatingUser();

      await service.register(dto);

      const userData = tx.user.create.mock.calls[0][0].data;
      expect(userData.passwordHash).not.toBe(dto.password);
      await expect(bcrypt.compare(dto.password, userData.passwordHash)).resolves.toBe(true);
    });

    it('sends a welcome email and returns tokens for immediate login', async () => {
      prisma.user.findUnique.mockResolvedValue(null);
      prisma.refreshToken.create.mockResolvedValue({});
      mockTransactionCreatingUser();

      const result = await service.register(dto);

      expect(mailService.sendWelcome).toHaveBeenCalledWith(dto.email, dto.firstName);
      expect(result.accessToken).toBe('signed.jwt.token');
      expect(result.refreshToken).toBe('signed.jwt.token');
      expect(result.user).toEqual({ id: 'new-user-1', email: dto.email, role: 'member' });
    });
  });

  describe('refresh', () => {
    it('rejects when stored refresh token is revoked', async () => {
      jwtService.verifyAsync.mockResolvedValue({ sub: 'u1', jti: 'jti-1' });
      prisma.refreshToken.findUnique.mockResolvedValue({
        id: 'jti-1',
        revoked: true,
        expiresAt: new Date(Date.now() + 10000),
        tokenHash: 'somehash',
      });

      await expect(service.refresh('token')).rejects.toBeInstanceOf(UnauthorizedException);
    });

    it('rejects when refresh token is expired', async () => {
      jwtService.verifyAsync.mockResolvedValue({ sub: 'u1', jti: 'jti-1' });
      prisma.refreshToken.findUnique.mockResolvedValue({
        id: 'jti-1',
        revoked: false,
        expiresAt: new Date(Date.now() - 10000),
        tokenHash: 'somehash',
      });

      await expect(service.refresh('token')).rejects.toBeInstanceOf(UnauthorizedException);
    });

    it('rejects when jwt verification fails', async () => {
      jwtService.verifyAsync.mockRejectedValue(new Error('invalid signature'));

      await expect(service.refresh('bad-token')).rejects.toBeInstanceOf(UnauthorizedException);
    });
  });
});
