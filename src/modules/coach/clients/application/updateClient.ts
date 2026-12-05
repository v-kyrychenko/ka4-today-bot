import type {ClientUpdateInput} from '#app/modules/coach/clients/domain/client.js';
import {clientsRepository} from '#app/modules/coach/clients/repository/clientsRepository.js';

export async function updateClient(coachId: number, clientId: number, input: ClientUpdateInput) {
    return clientsRepository.update(coachId, clientId, input);
}
