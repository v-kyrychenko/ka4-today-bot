import {strict as assert} from 'node:assert';
import {mkdtemp, rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {test} from 'node:test';
import {pathToFileURL} from 'node:url';
import {build} from 'esbuild';
import {drizzle} from 'drizzle-orm/node-postgres';

test('authenticated clients resolve the coach and isolate requests by that coach', async (t) => {
    const previousLocal = process.env.AWS_SAM_LOCAL;
    const previousSubject = process.env.LOCAL_AUTH_SUB;
    const queries = [];
    let total = 8;
    let emptyPage = false;
    let lastActivity = null;
    let failMeasurement = false;
    let duplicateKey = false;
    const generatedKey = 'a1457c5b-f7d7-4fe6-8826-9795ecc2851a';
    const suppliedKey = '5f2b5a6d-0ee2-4f35-93d3-9d65e21b0727';
    const db = drizzle({
        async query(config, params) {
            queries.push({sql: config.text, params});
            const insertsClient = config.text.startsWith('insert into "client"');
            if (insertsClient && duplicateKey) {
                return {rows: []};
            }

            if (failMeasurement && config.text.startsWith('insert into "body_measurement_log"')) {
                throw new Error('Measurement insert failed');
            }

            if (config.text.includes('from "coach"')) {
                return {rows: params[0] === 'linked-sub' ? [[42, 'linked-sub', 'Test', 'Coach', null, null]] : []};
            }

            if (config.text.startsWith('select')) {
                assert.match(config.text, /where \(?"client"\."coach_id" = \$1/);
            }

            if (config.text.includes('count(*)')) {
                return {rows: [[String(total)]]};
            }

            if (emptyPage) {
                return {rows: []};
            }

            return {
                rows: [
                    [
                        7,
                        42,
                        'Test',
                        'Client',
                        'ACTIVE',
                        '182',
                        '2000-01-01',
                        '2026-12-04 08:15:30.123456',
                        lastActivity,
                        null,
                        null,
                        'UNKNOWN',
                        '+380501234567',
                        'beginner',
                        insertsClient && params.includes(suppliedKey) ? suppliedKey : generatedKey,
                    ],
                ],
            };
        },
    });
    globalThis.__authenticatedClientsDb = db;

    try {
        const {handler} = await loadHandler();
        const claims = {sub: 'linked-sub', token_use: 'access'};
        const event = (jwtClaims = claims) => ({
            requestContext: {routeKey: 'GET /v1/clients', authorizer: {jwt: {claims: jwtClaims}}},
            pathParameters: {id: '999'},
            queryStringParameters: {page: '2', size: '3', coachId: '999'},
        });
        delete process.env.AWS_SAM_LOCAL;
        process.env.LOCAL_AUTH_SUB = 'untrusted-fixture';

        await t.test(
            'AWS uses Gateway claims, ignores caller coach IDs and local fixture, and preserves pagination',
            async () => {
                const response = await handler(event());
                assert.equal(response.statusCode, 200);
                const body = JSON.parse(response.body);
                assert.equal(Array.isArray(body), true);
                assert.equal(response.headers['X-Total-Count'], '8');
                assert.equal(body[0].coachId, 42);
                assert.equal(body[0].gender, 'UNKNOWN');
                assert.equal(body[0].phone, '+380501234567');
                assert.equal(body[0].fitnessLevel, 'beginner');
                assert.equal(body[0].createdAt, '2026-12-04T08:15:30.123Z');
                assert.equal(body[0].lastActivity, null);
                assert.equal(body[0].birthday, '2000-01-01');
                assert.deepEqual(queries[0].params, ['linked-sub', 1]);
                assert.deepEqual(queries[1].params, [42]);
                assert.deepEqual(queries[2].params, [42, 3, 6]);
            },
        );

        await t.test('list and detail responses return activity timestamps as UTC ISO strings', async () => {
            lastActivity = '2026-12-04 10:20:45.654321';

            try {
                const list = await handler(event());
                const detail = await handler({
                    requestContext: {routeKey: 'GET /v1/clients/{clientId}', authorizer: {jwt: {claims}}},
                    pathParameters: {clientId: '7'},
                });
                assert.equal(list.statusCode, 200);
                assert.equal(detail.statusCode, 200);
                assert.deepEqual(queries.at(-1).params, [42, 7, 1]);

                for (const client of [JSON.parse(list.body)[0], JSON.parse(detail.body)]) {
                    assert.deepEqual(Object.keys(client).slice(0, 3), ['id', 'key', 'coachId']);
                    assert.equal(client.key, generatedKey);
                    assert.equal(client.height, 182);
                    assert.equal('lang' in client, false);
                    assert.equal(client.createdAt, '2026-12-04T08:15:30.123Z');
                    assert.equal(client.lastActivity, '2026-12-04T10:20:45.654Z');
                }
            } finally {
                lastActivity = null;
            }
        });

        await t.test('empty pages keep the full total and empty coaches return zero', async () => {
            emptyPage = true;

            for (const expectedTotal of [8, 0]) {
                total = expectedTotal;
                const response = await handler(event());
                assert.equal(response.statusCode, 200);
                assert.deepEqual(JSON.parse(response.body), []);
                assert.equal(response.headers['X-Total-Count'], String(expectedTotal));
            }

            emptyPage = false;
            total = 8;
        });

        await t.test('page zero is accepted and invalid page/size values are rejected', async () => {
            queries.length = 0;
            assert.equal((await handler({...event(), queryStringParameters: null})).statusCode, 200);
            assert.deepEqual(queries[2].params, [42, 20]);
            queries.length = 0;
            assert.equal(
                (await handler({...event(), queryStringParameters: {page: '0', size: '100'}})).statusCode,
                200,
            );
            assert.deepEqual(queries[2].params, [42, 100]);

            for (const query of [{page: '-1'}, {page: '0.5'}, {size: '0'}, {size: '101'}]) {
                assert.equal((await handler({...event(), queryStringParameters: query})).statusCode, 400);
            }
        });

        await t.test('missing, blank, or ID-token claims fail before any database query', async () => {
            for (const invalid of [
                {},
                {sub: ''},
                {sub: 'linked-sub', token_use: 'id'},
                {sub: 42, token_use: 'access'},
            ]) {
                queries.length = 0;
                assert.equal((await handler(event(invalid))).statusCode, 401);
                assert.equal(queries.length, 0);
            }

            assert.equal((await handler({requestContext: {routeKey: 'GET /v1/clients'}})).statusCode, 401);
        });

        await t.test('valid identity without a coach returns 403 and never queries clients', async () => {
            queries.length = 0;
            assert.equal((await handler(event({...claims, sub: 'unknown-sub'}))).statusCode, 403);
            assert.equal(queries.length, 1);
        });

        await t.test('detail and write routes require a linked coach before validation', async () => {
            for (const routeKey of ['GET /v1/clients/{clientId}', 'POST /v1/clients', 'PUT /v1/clients/{clientId}']) {
                queries.length = 0;
                assert.equal((await handler({requestContext: {routeKey}})).statusCode, 401);
                assert.equal(queries.length, 0);
                const response = await handler({
                    requestContext: {...event({...claims, sub: 'unknown-sub'}).requestContext, routeKey},
                });
                assert.equal(response.statusCode, 403);
                assert.equal(queries.length, 1);
            }
        });

        await t.test('detail and update reject invalid IDs and hide missing or other-coach clients', async () => {
            for (const routeKey of ['GET /v1/clients/{clientId}', 'PUT /v1/clients/{clientId}']) {
                const request = {
                    requestContext: {routeKey, authorizer: {jwt: {claims}}},
                    queryStringParameters: {coachId: '999'},
                    body: JSON.stringify({notes: 'Test'}),
                };
                queries.length = 0;
                const invalid = await handler({...request, pathParameters: {clientId: '0'}});
                assert.equal(invalid.statusCode, 400);
                assert.equal(queries.length, 1);

                emptyPage = true;
                try {
                    const response = await handler({...request, pathParameters: {clientId: '88'}});
                    assert.equal(response.statusCode, 404);
                    const query = queries.at(-1);
                    assert.match(query.sql, /where \("client"\."coach_id" = \$\d and "client"\."id" = \$\d\)/);
                    assert.deepEqual(query.params, routeKey.startsWith('GET') ? [42, 88, 1] : ['Test', 42, 88]);
                } finally {
                    emptyPage = false;
                }
            }
        });

        const create = (payload) => handler({
            requestContext: {routeKey: 'POST /v1/clients', authorizer: {jwt: {claims}}},
            body: JSON.stringify(payload),
        });
        const required = {firstName: 'Test', lastName: 'Client', phone: '+380501234567'};

        await t.test('minimal create defaults status and skips a missing or null initial weight', async () => {
            for (const initialWeight of [undefined, null]) {
                queries.length = 0;
                const response = await create({...required, initialWeight});
                assert.equal(response.statusCode, 201);
                assert.equal(JSON.parse(response.body).key, generatedKey);
                assert.deepEqual(queries[2].params.slice(0, 6), [42, 'Test', 'Client', 'ACTIVE', null, null]);
                assert.deepEqual(queries.slice(1).map(({sql}) => sql.split(' ')[0]), ['begin', 'insert', 'commit']);
            }
        });

        await t.test('create stores the supplied key and a duplicate skips the initial measurement', async () => {
            const payload = {...required, key: suppliedKey, initialWeight: 82.5};
            queries.length = 0;
            const created = await create(payload);
            assert.equal(created.statusCode, 201);
            const client = JSON.parse(created.body);
            assert.deepEqual(Object.keys(client).slice(0, 3), ['id', 'key', 'coachId']);
            assert.equal(client.key, suppliedKey);
            assert.equal(queries[2].params.at(-1), suppliedKey);
            assert.match(queries[2].sql, /on conflict \("key"\) do nothing returning/);

            queries.length = 0;
            duplicateKey = true;
            try {
                const duplicate = await create(payload);
                assert.equal(duplicate.statusCode, 409);
                assert.equal(JSON.parse(duplicate.body).code, 'CLIENT_KEY_CONFLICT');
                assert.deepEqual(queries.slice(1).map(({sql}) => sql.split(' ')[0]), ['begin', 'insert', 'rollback']);
            } finally {
                duplicateKey = false;
            }
        });

        await t.test('create rejects invalid keys, and update rejects a supplied key', async () => {
            for (const key of [null, 'invalid-uuid']) {
                queries.length = 0;
                assert.equal((await create({...required, key})).statusCode, 400);
                assert.equal(queries.length, 1);
            }

            queries.length = 0;
            const response = await handler({
                requestContext: {routeKey: 'PUT /v1/clients/{clientId}', authorizer: {jwt: {claims}}},
                pathParameters: {clientId: '7'},
                body: JSON.stringify({notes: 'Update', key: generatedKey}),
            });
            assert.equal(response.statusCode, 400);
            assert.equal(queries.length, 1);
        });

        await t.test('measurement failure rolls back client creation', async () => {
            queries.length = 0;
            failMeasurement = true;
            try {
                assert.equal((await create({...required, initialWeight: 82.5})).statusCode, 500);
                assert.deepEqual(queries.slice(1).map(({sql}) => sql.split(' ')[0]),
                    ['begin', 'insert', 'insert', 'rollback']);
            } finally {
                failMeasurement = false;
            }
        });

        await t.test('create stores height and the initial weight in the same transaction', async () => {
            const payload = {
                firstName: 'Test',
                lastName: 'Client',
                status: 'ONLINE',
                height: 182,
                initialWeight: 82.5,
                birthday: '2000-01-01',
                phone: '+380501234567',
                fitnessLevel: 'beginner',
            };
            queries.length = 0;
            const response = await handler({
                requestContext: {routeKey: 'POST /v1/clients', authorizer: {jwt: {claims}}},
                body: JSON.stringify(payload),
            });
            assert.equal(response.statusCode, 201);
            assert.match(queries[2].sql, /insert into "client"/);
            assert.deepEqual(queries[2].params.slice(3, 6), ['ONLINE', '182', payload.birthday]);
            assert.deepEqual(queries[2].params.slice(-3), ['UNKNOWN', payload.phone, payload.fitnessLevel]);
            const day = Temporal.Instant.from(queries[2].params[6]).toZonedDateTimeISO('Europe/Kyiv')
                .toPlainDate()
                .toString();
            assert.match(queries[3].sql, /insert into "body_measurement_log"/);
            assert.deepEqual(queries[3].params, [7, day, '82.5', 'WEIGHT', 'kg']);
            assert.equal(queries[4].sql, 'commit');
            const result = JSON.parse(response.body);
            assert.equal(result.gender, 'UNKNOWN');
            assert.equal(result.phone, payload.phone);
            assert.equal(result.fitnessLevel, payload.fitnessLevel);
            assert.equal(result.createdAt, '2026-12-04T08:15:30.123Z');
            assert.equal(result.lastActivity, null);
        });

        await t.test('update clears nullable profile fields and preserves omitted gender', async () => {
            queries.length = 0;
            const response = await handler({
                requestContext: {routeKey: 'PUT /v1/clients/{clientId}', authorizer: {jwt: {claims}}},
                pathParameters: {clientId: '7'},
                body: JSON.stringify({height: null, fitnessLevel: null}),
            });
            assert.equal(response.statusCode, 200);
            const client = JSON.parse(response.body);
            assert.deepEqual(Object.keys(client).slice(0, 3), ['id', 'key', 'coachId']);
            assert.equal(client.key, generatedKey);
            assert.match(queries[1].sql, /set "height" = \$1, "fitness_level" = \$2 where/);
            assert.equal(queries.length, 2);
            assert.equal(JSON.parse(response.body).createdAt, '2026-12-04T08:15:30.123Z');
            assert.deepEqual(queries[1].params, [null, null, 42, 7]);
        });

        await t.test(
            'profile input rejects null gender, invalid types, and values beyond SQL column lengths',
            async () => {
                for (const payload of [
                    {gender: null},
                    {gender: ''},
                    {gender: 'x'.repeat(21)},
                    {phone: 42},
                    {phone: null},
                    {phone: ' '},
                    {initialWeight: 82.5},
                    {phone: 'x'.repeat(51)},
                    {fitnessLevel: 'x'.repeat(26)},
                    {gender: 'invalid'},
                    {fitnessLevel: 'invalid'},
                    {firstName: ' '},
                    {lastName: 'x'.repeat(61)},
                    {lang: null},
                    {status: 'invalid'},
                    {birthday: '2025-02-29'},
                    {birthday: '2000-13-01'},
                    {birthday: '2000-1-01'},
                    {notes: 42},
                    {goals: false},
                    {coachId: 999},
                    {},
                ]) {
                    queries.length = 0;
                    const response = await handler({
                        requestContext: {routeKey: 'PUT /v1/clients/{clientId}', authorizer: {jwt: {claims}}},
                        pathParameters: {clientId: '7'},
                        body: JSON.stringify(payload),
                    });
                    assert.equal(response.statusCode, 400);
                    assert.equal(typeof JSON.parse(response.body).message, 'string');
                    assert.equal(queries.length, 1);
                }
            },
        );

        await t.test(
            'create schema validates required fields and rejects unknown fields before persistence',
            async () => {
                const payload = {
                    firstName: 'Test',
                    lastName: 'Client',
                    status: 'ACTIVE',
                    phone: '+380501234567',
                    birthday: '2000-02-29',
                };

                for (const input of [
                    {...payload, firstName: undefined},
                    {...payload, lastName: undefined},
                    {...payload, phone: undefined},
                    {...payload, firstName: ' '},
                    {...payload, lastName: ' '},
                    {...payload, phone: ' '},
                    {...payload, lang: 'uk'},
                    {...payload, height: 49},
                    {...payload, height: 251},
                    {...payload, initialWeight: 0},
                    {...payload, initialWeight: 501},
                    {...payload, initialWeight: 82.55},
                    {...payload, status: null},
                    {...payload, birthday: '2001-02-29'},
                    {...payload, id: 7},
                    {...payload, coachId: 999},
                ]) {
                    queries.length = 0;
                    const response = await handler({
                        requestContext: {routeKey: 'POST /v1/clients', authorizer: {jwt: {claims}}},
                        body: JSON.stringify(input),
                    });
                    assert.equal(response.statusCode, 400);
                    assert.equal(queries.length, 1);
                }
            },
        );

        await t.test('schemas trim required text and accept all gender and fitness level values', async () => {
            const profiles = [
                {gender: 'male', fitnessLevel: 'beginner'},
                {gender: 'female', fitnessLevel: 'intermediate'},
                {gender: 'other', fitnessLevel: 'advanced'},
            ];

            for (const profile of profiles) {
                queries.length = 0;
                const response = await handler({
                    requestContext: {routeKey: 'POST /v1/clients', authorizer: {jwt: {claims}}},
                    body: JSON.stringify({
                        firstName: ' Тарас ',
                        lastName: ' Коваль ',
                        status: ' ACTIVE ',
                        phone: ' 123 ',
                        birthday: ' 2000-02-29 ',
                        ...profile,
                    }),
                });
                assert.equal(response.statusCode, 201);
                assert.deepEqual(queries[2].params.slice(0, 6), [42, 'Тарас', 'Коваль', 'ACTIVE', null, '2000-02-29']);
                assert.deepEqual(queries[2].params.slice(-3), [profile.gender, '123', profile.fitnessLevel]);
            }
        });

        await t.test('body parsing rejects malformed JSON and non-object bodies as HTTP 400', async () => {
            for (const body of [undefined, '', '{', 'null', '[]', '42', '"text"']) {
                queries.length = 0;
                const response = await handler({
                    requestContext: {routeKey: 'PUT /v1/clients/{clientId}', authorizer: {jwt: {claims}}},
                    pathParameters: {clientId: '7'},
                    body,
                });
                assert.equal(response.statusCode, 400);
                assert.equal(queries.length, 1);
            }
        });

        await t.test('local fixture works without a token only under SAM local', async () => {
            process.env.AWS_SAM_LOCAL = 'true';
            process.env.LOCAL_AUTH_SUB = 'linked-sub';
            assert.equal((await handler({requestContext: {routeKey: 'GET /v1/clients'}})).statusCode, 200);
            process.env.LOCAL_AUTH_SUB = 'unknown-sub';
            assert.equal((await handler(event())).statusCode, 403);
            delete process.env.LOCAL_AUTH_SUB;
            assert.equal((await handler(event())).statusCode, 401);
            process.env.AWS_SAM_LOCAL = 'false';
            process.env.LOCAL_AUTH_SUB = 'linked-sub';
            assert.equal((await handler(event({}))).statusCode, 401);
        });

        await t.test('legacy client routes no longer dispatch', async () => {
            for (const routeKey of [
                'GET /clients',
                'GET /clients/{clientId}',
                'POST /clients',
                'PUT /clients/{clientId}',
                'GET /coaches/{id}/clients',
                'GET /coaches/{id}/clients/{clientId}',
                'POST /coaches/{id}/clients',
                'PUT /coaches/{id}/clients/{clientId}',
            ]) {
                assert.equal((await handler({requestContext: {routeKey}})).statusCode, 405);
            }
        });
    } finally {
        restoreEnv('AWS_SAM_LOCAL', previousLocal);
        restoreEnv('LOCAL_AUTH_SUB', previousSubject);
        delete globalThis.__authenticatedClientsDb;
    }
});

function restoreEnv(key, value) {
    if (value === undefined) {
        delete process.env[key];
    } else {
        process.env[key] = value;
    }
}

async function loadHandler() {
    const directory = await mkdtemp(path.join(tmpdir(), 'authenticated-clients-'));
    const outfile = path.join(directory, 'handler.mjs');
    await build({
        entryPoints: ['src/modules/coach/clients/api/index.ts'],
        bundle: true,
        outfile,
        format: 'esm',
        platform: 'node',
        plugins: [
            {
                name: 'authenticated-clients-database',
                setup(context) {
                    context.onResolve({filter: /postgresDb\.js$/}, () => ({path: 'db', namespace: 'auth-test'}));
                    context.onResolve({filter: /appInitializer\.js$/}, () => ({path: 'init', namespace: 'auth-test'}));
                    context.onLoad({filter: /.*/, namespace: 'auth-test'}, (args) => ({
                        contents:
                            args.path === 'db'
                                ? 'export const getPostgresDb = () => globalThis.__authenticatedClientsDb;'
                                : 'export const initializeApp = async () => {};',
                        loader: 'js',
                    }));
                },
            },
        ],
    });

    try {
        return await import(pathToFileURL(outfile).href);
    } finally {
        await rm(directory, {recursive: true, force: true});
    }
}
