import {BadRequestError} from '../../../../shared/errors';
import {
    assertAllowedKeys,
    getPathParam,
    jsonResponse,
    paginatedJsonResponse,
    parsePagination,
    parseOptionalNullableString,
    parseRequiredDate,
    parseRequiredString,
} from '../../../../shared/http/apiHelpers.js';
import {parseJsonBody} from '../../../../shared/http/requestBody.js';
import type {ApiGatewayHttpEvent, LambdaResponse} from '../../../../shared/types/aws.js';
import {createClient} from '../application/createClient.js';
import {getClientById} from '../application/getClient.js';
import {listClients} from '../application/listClients.js';
import {updateClient} from '../application/updateClient.js';
import {CLIENT_STATUSES, type ClientCreateInput, type ClientStatus, type ClientUpdateInput} from '../domain/client.js';
import type {AuthenticatedCoachContext} from '../../auth/application/withAuthenticatedCoach.js';

const clientInputKeys = [
    'firstName', 'lastName', 'status', 'lang', 'birthday', 'goals', 'notes', 'gender', 'phone', 'fitnessLevel',
];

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

    return jsonResponse(201, await createClient(coachId, parseCreateInput(event)));
}

export async function handleClientsUpdate(event: ApiGatewayHttpEvent): Promise<LambdaResponse> {
    const coachId = parseRequiredPositiveIntegerPathParam(event, 'id');
    const clientId = parseRequiredPositiveIntegerPathParam(event, 'clientId');

    return jsonResponse(200, await updateClient(coachId, clientId, parseUpdateInput(event)));
}

function parseCreateInput(event: ApiGatewayHttpEvent): ClientCreateInput {
    const body = parseRequestBody(event);
    assertAllowedKeys(body, clientInputKeys);

    return {
        firstName: parseRequiredString(body, 'firstName', 60),
        lastName: parseRequiredString(body, 'lastName', 60),
        status: parseClientStatus(body, 'status'),
        lang: parseRequiredString(body, 'lang', 10),
        birthday: parseRequiredDate(body, 'birthday'),
        goals: parseOptionalNullableString(body, 'goals'),
        notes: parseOptionalNullableString(body, 'notes'),
        ...parseProfileInput(body),
    };
}

function parseUpdateInput(event: ApiGatewayHttpEvent): ClientUpdateInput {
    const body = parseRequestBody(event);
    assertAllowedKeys(body, clientInputKeys);

    const input: ClientUpdateInput = parseProfileInput(body);

    if ('firstName' in body) {
        input.firstName = parseRequiredString(body, 'firstName', 60);
    }
    if ('lastName' in body) {
        input.lastName = parseRequiredString(body, 'lastName', 60);
    }
    if ('status' in body) {
        input.status = parseClientStatus(body, 'status');
    }
    if ('lang' in body) {
        input.lang = parseRequiredString(body, 'lang', 10);
    }
    if ('birthday' in body) {
        input.birthday = parseRequiredDate(body, 'birthday');
    }
    if ('goals' in body) {
        input.goals = parseOptionalNullableString(body, 'goals');
    }
    if ('notes' in body) {
        input.notes = parseOptionalNullableString(body, 'notes');
    }

    if (Object.keys(input).length === 0) {
        throw new BadRequestError('Request body must include at least one updatable field');
    }

    return input;
}

function parseRequestBody(event: ApiGatewayHttpEvent): Record<string, unknown> {
    const body = parseJsonBody<unknown>(event);

    if (!body || typeof body !== 'object' || Array.isArray(body)) {
        throw new BadRequestError('Request body must be a JSON object');
    }

    return body as Record<string, unknown>;
}

function parseProfileInput(body: Record<string, unknown>): ClientUpdateInput {
    const input: ClientUpdateInput = {};
    if ('gender' in body) {
        input.gender = parseRequiredString(body, 'gender', 20);
    }
    if ('phone' in body) {
        input.phone = parseNullableProfileString(body, 'phone', 50);
    }
    if ('fitnessLevel' in body) {
        input.fitnessLevel = parseNullableProfileString(body, 'fitnessLevel', 25);
    }
    return input;
}

function parseNullableProfileString(body: Record<string, unknown>, name: string, maxLength: number) {
    const value = parseOptionalNullableString(body, name);
    if (value && value.length > maxLength) {
        throw new BadRequestError(`Field '${name}' must be at most ${maxLength} characters`);
    }
    return value;
}

function parseRequiredPositiveIntegerPathParam(event: ApiGatewayHttpEvent, name: string): number {
    const value = getPathParam(event, name);
    const parsed = Number(value);

    if (!Number.isInteger(parsed) || parsed <= 0) {
        throw new BadRequestError(`Path param '${name}' must be a positive integer`);
    }

    return parsed;
}

function parseClientStatus(body: Record<string, unknown>, name: string): ClientStatus {
    const value = parseRequiredString(body, name, 20);

    if (!CLIENT_STATUSES.includes(value as ClientStatus)) {
        throw new BadRequestError(`Field '${name}' must be one of: ${CLIENT_STATUSES.join(', ')}`);
    }

    return value as ClientStatus;
}
