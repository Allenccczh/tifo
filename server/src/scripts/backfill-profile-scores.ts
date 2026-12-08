import 'dotenv/config';
import { Prisma, PrismaClient } from '@prisma/client';
import { refreshProfileScore } from '../common/utils/profile-score';
import { ConflictException } from '@nestjs/common';

const kinds = ['player', 'team', 'agent'] as const;

export async function backfillProfileScores(db: PrismaClient, profiles: readonly (typeof kinds)[number][] = kinds) {
  const totals = { player: 0, team: 0, agent: 0 };
  for (const kind of profiles) {
    let after = 0;
    for (;;) {
      const args = { where: { id: { gt: after } }, select: { id: true }, take: 200, orderBy: { id: 'asc' as const } };
      const rows = await (kind === 'player' ? db.playerProfile.findMany(args)
        : kind === 'team' ? db.teamProfile.findMany(args) : db.agentProfile.findMany(args));
      if (!rows.length) break;
      for (const row of rows) {
        for (let attempt = 0; ; attempt++) {
          try {
            await db.$transaction(tx => refreshProfileScore(tx, kind, row.id), { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted });
            break;
          } catch (error) {
            if (!(error instanceof ConflictException) || attempt >= 2) throw error;
          }
        }
        totals[kind]++;
      }
      after = rows[rows.length - 1].id;
    }
  }
  return totals;
}

if (require.main === module) {
  const db = new PrismaClient();
  const selected = process.argv.includes('--teams-only') ? ['team'] as const
    : process.argv.includes('--agents-only') ? ['agent'] as const : kinds;
  backfillProfileScores(db, selected).then(result => console.log(JSON.stringify(result)))
    .catch(error => { console.error(error.message); process.exitCode = 1; })
    .finally(() => db.$disconnect());
}
