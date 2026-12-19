import {
    jsonResponse,
    paginatedJsonResponse,
    parsePagination,
    parseRequiredPositiveIntegerPathParam,
} from '#app/shared/http/apiHelpers.js';
import {parseRequestBody} from '#app/shared/http/requestBody.js';
import type {ApiGatewayHttpEvent, LambdaResponse} from '#app/shared/types/aws.js';
import {createClient} from '#app/modules/coach/clients/application/createClient.js';
import {getClientById} from '#app/modules/coach/clients/application/getClient.js';
import {listClients} from '#app/modules/coach/clients/application/listClients.js';
import {updateClient} from '#app/modules/coach/clients/application/updateClient.js';
import {clientCreateSchema, clientUpdateSchema} from '#app/modules/coach/clients/domain/client.js';
import type {AuthenticatedCoachContext} from '#app/modules/coach/auth/application/withAuthenticatedCoach.js';

export async function handleAuthenticatedClientsList(context: AuthenticatedCoachContext): Promise<LambdaResponse> {
    return handleList(context.event, context.coach.id);
}

async function handleList(event: ApiGatewayHttpEvent, coachId: number): Promise<LambdaResponse> {
    const pagination = parsePagination(event);
    const result = await listClients({coachId, ...pagination});

    return paginatedJsonResponse(result.items, result.total);
}

export async function handleClientsGet(context: AuthenticatedCoachContext): Promise<LambdaResponse> {
    const clientId = parseRequiredPositiveIntegerPathParam(context.event, 'clientId');

    return jsonResponse(200, await getClientById(context.coach.id, clientId));
}

export async function handleClientsCreate(context: AuthenticatedCoachContext): Promise<LambdaResponse> {
    const input = parseRequestBody(context.event, clientCreateSchema);

    return jsonResponse(201, await createClient(context.coach.id, input));
}

export async function handleClientsUpdate(context: AuthenticatedCoachContext): Promise<LambdaResponse> {
    const clientId = parseRequiredPositiveIntegerPathParam(context.event, 'clientId');
    const input = parseRequestBody(context.event, clientUpdateSchema);

    return jsonResponse(200, await updateClient(context.coach.id, clientId, input));
}
