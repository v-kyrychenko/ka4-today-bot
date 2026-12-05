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

export async function handleClientsGet(event: ApiGatewayHttpEvent): Promise<LambdaResponse> {
    return handleGetById(event);
}

export async function handleAuthenticatedClientsList(context: AuthenticatedCoachContext): Promise<LambdaResponse> {
    return handleList(context.event, context.coach.id);
}

async function handleList(event: ApiGatewayHttpEvent, coachId: number): Promise<LambdaResponse> {
    const pagination = parsePagination(event);
    const result = await listClients({coachId, ...pagination});

    return paginatedJsonResponse(result.items, result.total);
}

async function handleGetById(event: ApiGatewayHttpEvent): Promise<LambdaResponse> {
    const coachId = parseRequiredPositiveIntegerPathParam(event, 'id');
    const clientId = parseRequiredPositiveIntegerPathParam(event, 'clientId');

    return jsonResponse(200, await getClientById(coachId, clientId));
}

export async function handleClientsCreate(event: ApiGatewayHttpEvent): Promise<LambdaResponse> {
    const coachId = parseRequiredPositiveIntegerPathParam(event, 'id');
    const input = parseRequestBody(event, clientCreateSchema);

    return jsonResponse(201, await createClient(coachId, input));
}

export async function handleClientsUpdate(event: ApiGatewayHttpEvent): Promise<LambdaResponse> {
    const coachId = parseRequiredPositiveIntegerPathParam(event, 'id');
    const clientId = parseRequiredPositiveIntegerPathParam(event, 'clientId');
    const input = parseRequestBody(event, clientUpdateSchema);

    return jsonResponse(200, await updateClient(coachId, clientId, input));
}
