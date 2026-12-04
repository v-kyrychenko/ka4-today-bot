import {eq} from 'drizzle-orm';
import {coachMapper} from '../../../../infrastructure/persistence/postgres/mappers/coachMapper.js';
import {getPostgresDb} from '../../../../infrastructure/persistence/postgres/postgresDb.js';
import {coach} from '../../../../infrastructure/persistence/postgres/schema/coach.js';

export const coachRepository = {findBySubject};

async function findBySubject(subject: string) {
    const [row] = await getPostgresDb().select().from(coach).where(eq(coach.sub, subject)).limit(1);
    return row ? coachMapper.toAppModel(row) : undefined;
}
