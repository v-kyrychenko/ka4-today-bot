import type {ClientListRequest} from '#app/modules/coach/clients/domain/client.js';
import {clientsRepository} from '#app/modules/coach/clients/repository/clientsRepository.js';

export async function listClients(input: ClientListRequest) {
    return clientsRepository.findAll(input);
}
