import { Injectable } from '@nestjs/common';
import { MemberStatus, Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { ReportQueryDto } from './dto/report-query.dto';
import { EventsReportData, MembersReportData } from './interfaces/report-data.interface';

@Injectable()
export class ReportsService {
  constructor(private readonly prisma: PrismaService) {}

  async getMembersReport(query: ReportQueryDto): Promise<MembersReportData> {
    const dateFilter: Prisma.MemberWhereInput = {
      ...(query.from || query.to
        ? {
            joinedAt: {
              ...(query.from ? { gte: new Date(query.from) } : {}),
              ...(query.to ? { lte: new Date(query.to) } : {}),
            },
          }
        : {}),
    };

    // Growth-by-month is aggregated in Postgres (GROUP BY) rather than by pulling every
    // member row into Node and reducing it in memory — the latter doesn't scale as the
    // members table grows and only ever needed the aggregate counts, not the raw rows.
    const growthWhere = Prisma.sql`
      WHERE 1=1
      ${query.from ? Prisma.sql`AND "joined_at" >= ${new Date(query.from)}` : Prisma.empty}
      ${query.to ? Prisma.sql`AND "joined_at" <= ${new Date(query.to)}` : Prisma.empty}
    `;

    const [total, byStatusRaw, byTypeRaw, growthRaw, expiring] = await Promise.all([
      this.prisma.member.count({ where: dateFilter }),
      this.prisma.member.groupBy({ by: ['status'], where: dateFilter, _count: true }),
      this.prisma.member.groupBy({ by: ['membershipType'], where: dateFilter, _count: true }),
      this.prisma.$queryRaw<{ month: string; count: bigint }[]>(Prisma.sql`
        SELECT TO_CHAR("joined_at", 'YYYY-MM') AS month, COUNT(*) AS count
        FROM members
        ${growthWhere}
        GROUP BY month
        ORDER BY month ASC
      `),
      this.prisma.member.findMany({
        where: {
          status: MemberStatus.active,
          expiresAt: {
            gte: new Date(),
            lte: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
          },
        },
        include: { user: { select: { email: true } } },
        orderBy: { expiresAt: 'asc' },
      }),
    ]);

    const byStatus: Record<string, number> = {};
    for (const row of byStatusRaw) {
      byStatus[row.status] = row._count;
    }

    const byType: Record<string, number> = {};
    for (const row of byTypeRaw) {
      byType[row.membershipType] = row._count;
    }

    const growth = growthRaw.map((row) => ({ month: row.month, count: Number(row.count) }));

    return {
      totalMembers: total,
      byStatus,
      byType,
      growth,
      expiringSoon: expiring.map((member) => ({
        id: member.id,
        fullName: `${member.firstName} ${member.lastName}`,
        email: member.user.email,
        expiresAt: member.expiresAt?.toISOString() ?? '',
      })),
    };
  }

  async getEventsReport(query: ReportQueryDto): Promise<EventsReportData> {
    const dateFilter: Prisma.EventWhereInput = {
      ...(query.from || query.to
        ? {
            startDate: {
              ...(query.from ? { gte: new Date(query.from) } : {}),
              ...(query.to ? { lte: new Date(query.to) } : {}),
            },
          }
        : {}),
    };

    const [total, byStatusRaw, events, attendanceAgg] = await Promise.all([
      this.prisma.event.count({ where: dateFilter }),
      this.prisma.event.groupBy({ by: ['status'], where: dateFilter, _count: true }),
      this.prisma.event.findMany({
        where: dateFilter,
        include: { _count: { select: { registrations: true } } },
        orderBy: { startDate: 'desc' },
        take: 5,
      }),
      this.prisma.registration.aggregate({
        where: { event: dateFilter },
        _count: { _all: true },
      }),
    ]);

    const attendedCount = await this.prisma.registration.count({
      where: { event: dateFilter, attended: true },
    });

    const byStatus: Record<string, number> = {};
    for (const row of byStatusRaw) {
      byStatus[row.status] = row._count;
    }

    const totalRegistrations = attendanceAgg._count._all;

    const popularEvents = [...events]
      .sort((a, b) => b._count.registrations - a._count.registrations)
      .slice(0, 5)
      .map((event) => ({ title: event.title, registrationsCount: event._count.registrations }));

    return {
      totalEvents: total,
      byStatus,
      attendance: {
        totalRegistrations,
        totalAttended: attendedCount,
        attendanceRate: totalRegistrations > 0 ? attendedCount / totalRegistrations : 0,
      },
      popularEvents,
    };
  }
}
