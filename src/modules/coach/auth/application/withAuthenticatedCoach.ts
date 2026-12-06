import {HttpApiError} from '#app/shared/errors/index.js';
import {getAuthenticatedSubject} from '#app/shared/http/auth/getAuthenticatedSubject.js';
import type {ApiAction} from '#app/shared/http/controllers/createMethodController.js';
import type {ApiGatewayHttpEvent, LambdaResponse} from '#app/shared/types/aws.js';
import type {Coach} from '#app/modules/coach/auth/domain/coach.js';
import {coachRepository} from '#app/modules/coach/auth/repository/coachRepository.js';

export interface AuthenticatedCoachContext {
    event: ApiGatewayHttpEvent;
    coach: Coach;
}

type AuthenticatedCoachAction = (context: AuthenticatedCoachContext) => Promise<LambdaResponse>;

export function withAuthenticatedCoach(action: AuthenticatedCoachAction): ApiAction {
    return async (event) => {
        const subject = getAuthenticatedSubject(event);
        const coach = await coachRepository.findBySubject(subject);

        if (!coach) {
            throw new HttpApiError(403, 'COACH_NOT_FOUND', 'No coach is linked to this user');
        }

        return action({event, coach});
    };
}
