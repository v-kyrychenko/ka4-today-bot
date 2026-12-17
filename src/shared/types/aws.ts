export interface LambdaResponse {
    statusCode: number;
    body: string;
    headers?: Record<string, string>;
}

export function buildSuccessResponse(): LambdaResponse {
    return {
        statusCode: 200,
        body: JSON.stringify({ok: true}),
    };
}

export function buildResponse(statusCode: number, message: string): LambdaResponse {
    return {
        statusCode,
        body: JSON.stringify({message}),
    };
}

export interface ApiGatewayHttpEvent {
    requestContext?: {
        routeKey?: string;
        authorizer?: {
            jwt?: {
                claims?: Record<string, unknown>;
            };
        };
        http?: {
            method?: string;
            path?: string;
        };
    };
    headers?: Record<string, string | undefined>;
    queryStringParameters?: Record<string, string | undefined> | null;
    pathParameters?: Record<string, string | undefined> | null;
    body?: string | null;
}

export interface SqsRecord {
    body: string;
    messageId?: string;
}

export interface SqsEvent {
    Records: SqsRecord[];
}
