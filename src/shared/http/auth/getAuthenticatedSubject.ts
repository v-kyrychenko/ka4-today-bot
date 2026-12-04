import {getEnvVar} from '../../../app/config/getEnvVar.js';
import {HttpApiError} from '../../errors';
import type {ApiGatewayHttpEvent} from '../../types/aws.js';

enum TokenUse {
    Access = 'access',
}

export function getAuthenticatedSubject(event: ApiGatewayHttpEvent): string {
    if (getEnvVar('AWS_SAM_LOCAL', false) === 'true') {
        return requireSubject(getEnvVar('LOCAL_AUTH_SUB', false));
    }

    const claims = event.requestContext?.authorizer?.jwt?.claims;
    if (claims?.token_use !== TokenUse.Access) {
        throw new HttpApiError(401, 'UNAUTHORIZED', 'An access token is required');
    }

    return requireSubject(claims.sub);
}

function requireSubject(value: unknown): string {
    if (typeof value !== 'string' || !value.trim()) {
        throw new HttpApiError(401, 'UNAUTHORIZED', 'Authenticated subject is required');
    }

    return value;
}
