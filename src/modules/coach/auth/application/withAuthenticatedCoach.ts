import {HttpApiError} from '../../../../shared/errors';
import {getAuthenticatedSubject} from '../../../../shared/http/auth/getAuthenticatedSubject.js';
import type {ApiAction} from '../../../../shared/http/controllers/createMethodController.js';
import type {ApiGatewayHttpEvent, LambdaResponse} from '../../../../shared/types/aws.js';
import type {Coach} from '../domain/coach.js';
import {coachRepository} from '../repository/coachRepository.js';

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
