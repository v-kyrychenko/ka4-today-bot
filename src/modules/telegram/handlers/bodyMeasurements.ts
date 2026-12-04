import {HttpApiError} from '../../../shared/errors';
import {jsonResponse} from '../../../shared/http/apiHelpers.js';
import {parseRequestBody} from '../../../shared/http/requestBody.js';
import type {ApiGatewayHttpEvent, LambdaResponse} from '../../../shared/types/aws.js';
import {bodyMeasurementService} from '../features/measurements/bodyMeasurementService.js';
import {
    bodyMeasurementsRequestSchema,
    type BodyMeasurementCreateInput,
    type BodyMeasurementsRequest,
} from '../features/measurements/bodyMeasurementsModel.js';
import {miniAppService} from '../features/web/miniAppService.js';
import {tgUserRepository} from '../repository/tgUserRepository.js';

export async function handleBodyMeasurementsCreate(event: ApiGatewayHttpEvent): Promise<LambdaResponse> {
    const request = parseRequestBody(event, bodyMeasurementsRequestSchema);
    const miniAppUser = miniAppService.validate(request.initData);
    const user = await tgUserRepository.findActiveByChatId(miniAppUser.id);

    if (!user) {
        throw new HttpApiError(404, 'TELEGRAM_USER_NOT_FOUND', 'Telegram user was not found');
    }
    if (user.clientId == null) {
        throw new HttpApiError(404, 'TELEGRAM_CLIENT_NOT_LINKED', 'Telegram user is not linked to a client');
    }

    await bodyMeasurementService.store(toCreateInput(user.clientId, request));
    return jsonResponse(201, {ok: true});
}

function toCreateInput(clientId: number, request: BodyMeasurementsRequest): BodyMeasurementCreateInput[] {
    return request.measurements.map(measurement => ({
        clientId,
        createdAt: request.measuredAt,
        amount: measurement.value,
        type: measurement.type,
        unitKey: measurement.unit,
    }));
}
