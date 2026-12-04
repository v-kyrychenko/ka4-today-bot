import type {Coach} from '../../../../modules/coach/auth/domain/coach.js';
import type {CoachRow} from '../models/coachRow.js';

export const coachMapper = {toAppModel};

function toAppModel(row: CoachRow): Coach {
    return {
        id: row.id,
        sub: row.sub,
        firstName: row.first_name,
        lastName: row.last_name,
        bio: row.bio,
        specialization: row.specialization,
    };
}
