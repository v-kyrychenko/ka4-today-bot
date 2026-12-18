import {log, logError} from '#app/shared/logging/index.js';

type HttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
type ErrorWithStatus = Error & {status?: number; statusCode?: number};
type ErrorClassConstructor = new (message?: string, statusCode?: number) => ErrorWithStatus;

export interface HttpRequestParams<TBody = unknown> {
    method?: HttpMethod;
    path: string;
    endpointUrl?: string;
    logUrl?: string;
    headers?: Record<string, string>;
    body?: TBody | null;
    label?: string;
    errorClass?: ErrorClassConstructor;
    hideResponse?: boolean;
    hidePayload?: boolean;
}

interface HandleFetchParams {
    fullUrl: string;
    logUrl: string;
    requestInit: RequestInit;
    method: HttpMethod;
    label: string;
    hideResponse: boolean;
    hidePayload: boolean;
    errorClass: ErrorClassConstructor;
    start: number;
    path: string;
    errorTarget: string;
}

export async function httpRequest<TResponse, TBody = unknown>(request: HttpRequestParams<TBody>): Promise<TResponse> {
    const method = request.method === undefined ? 'GET' : request.method;
    const label = request.label === undefined ? 'HTTP' : request.label;
    const errorClass = request.errorClass === undefined ? Error : request.errorClass;
    const hideResponse = request.hideResponse === undefined ? true : request.hideResponse;
    const hidePayload = request.hidePayload ?? false;
    const fullUrl = request.endpointUrl ? `${request.endpointUrl}${request.path}` : request.path;
    const safeLogUrl = request.logUrl ?? fullUrl;
    const errorTarget = request.logUrl ?? request.path;
    const {requestInit, printableBody} = buildRequest(method, request.headers, request.body);

    const loggedBody = hidePayload ? '#hidden' : printableBody;
    log(`### ${label}:start: ${method} request to url = ${safeLogUrl}, body = ${loggedBody}`);
    const start = Date.now();

    try {
        return await handleFetch<TResponse>({
            fullUrl,
            logUrl: safeLogUrl,
            requestInit,
            method,
            label,
            hideResponse,
            hidePayload,
            errorClass,
            start,
            path: request.path,
            errorTarget,
        });
    } catch (error) {
        if (error instanceof errorClass) {
            throw error;
        }

        const duration = Date.now() - start;
        const errorMessage = error instanceof Error ? error.message : String(error);
        const normalized = hidePayload ? '#hidden' : errorMessage.replace(/\s+/g, ' ')
            .trim();
        logError(`### ${label}:stop: low-level error: ${method} response from url = ${safeLogUrl},
         status = n/a, time = ${duration} ms, response = ${normalized}`);

        throw new errorClass(`Failed ${label} request to ${errorTarget}: ${normalized}`);
    }
}

async function handleFetch<TResponse>(request: HandleFetchParams): Promise<TResponse> {
    const response = await fetch(request.fullUrl, request.requestInit);
    const duration = Date.now() - request.start;

    const responseBody = (await response.json()) as TResponse;
    const rawText = JSON.stringify(responseBody)
        .replace(/\s+/g, ' ');
    const logResponse = request.hidePayload || request.hideResponse ? '#hidden' : truncate(rawText);

    if (!response.ok) {
        const errorBody = request.hidePayload ? '#hidden' : rawText;
        logError(`### ${request.label}:stop: api-level error: ${request.method} response from url = ${request.logUrl},
        status = ${response.status}, time = ${duration} ms, response = ${errorBody}`);
        const error = new request.errorClass(`Failed ${request.label} request to ${request.errorTarget}: ${errorBody}`);
        error.status = response.status;

        throw error;
    }

    log(`### ${request.label}:stop: ${request.method} response from url = ${request.logUrl},
    status = ${response.status}, time = ${duration} ms, response = ${logResponse}`);

    return responseBody;
}

function truncate(text: string, maxLength = 1000): string {
    return text.length > maxLength ? `${text.slice(0, maxLength)}...[truncated]` : text;
}

export function buildRequest<TBody = unknown>(
    method: HttpMethod,
    headers: Record<string, string> = {},
    body: TBody | null = null,
): {requestInit: RequestInit; printableBody: string} {
    const isFormData = body instanceof FormData;
    let requestBody: BodyInit | null = null;
    let printableBody = 'null';

    if (method !== 'GET' && body) {
        if (isFormData) {
            requestBody = body;
            printableBody = '#form-data';
        } else if (typeof body === 'string') {
            requestBody = body;
            printableBody = body;
        } else {
            requestBody = JSON.stringify(body);
            printableBody = requestBody;
        }
    }

    const requestInit: RequestInit = {
        method,
        headers,
        ...(requestBody ? {body: requestBody} : {}),
    };

    return {requestInit, printableBody};
}
