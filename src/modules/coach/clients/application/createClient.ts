import type {ClientCreateInput} from '#app/modules/coach/clients/domain/client.js';
import {clientsRepository} from '#app/modules/coach/clients/repository/clientsRepository.js';

export async function createClient(coachId: number, input: ClientCreateInput) {
    return clientsRepository.create(coachId, input);
}
