import {strict as assert} from 'node:assert';
import {readFile} from 'node:fs/promises';
import {test} from 'node:test';
import satori from 'satori';
import {loadSourceModule} from '../../../../helpers/loadSourceModule.mjs';

const {createTemplate} = await loadSourceModule('src/modules/telegram/features/progress/template/template.ts');
const {IMAGE_WIDTH, IMAGE_HEIGHT, FONT_FAMILY, FONT_FILE_NAME, LOGO_FILE_NAME, theme} = await loadSourceModule(
    'src/modules/telegram/features/progress/template/styles.ts',
);
const {sampleViewModel} = await loadSourceModule('test/modules/telegram/commands/progress/sampleViewModel.ts');

const padding = 72;
const gap = 28;

test('progress cards fit inside the canvas for even and odd metric counts', async (t) => {
    const font = await readFile(`assets/${FONT_FILE_NAME}`);
    const logo = await readFile(`assets/${LOGO_FILE_NAME}`);
    const logoSrc = `data:image/svg+xml;base64,${logo.toString('base64')}`;

    for (const count of [1, 2, 5, 6]) {
        await t.test(`${count} metrics`, async () => {
            const model = {...sampleViewModel, metrics: sampleViewModel.metrics.slice(0, count)};
            const svg = await satori(createTemplate(model, logoSrc), {
                width: IMAGE_WIDTH,
                height: IMAGE_HEIGHT,
                fonts: [{name: FONT_FAMILY, data: font, weight: 400, style: 'normal'}],
            });

            const cards = readCards(svg);
            assert.equal(cards.length, count);
            assertRowsFit(cards);
        });
    }
});

function readCards(svg) {
    const cardPaths = [...svg.matchAll(/<path\b[^>]*>/g)]
        .map(([tag]) => tag)
        .filter((tag) => tag.includes(`fill="${theme.colors.cardBackground}"`));

    return cardPaths.map((tag) => ({
        x: readAttribute(tag, 'x'),
        y: readAttribute(tag, 'y'),
        width: readAttribute(tag, 'width'),
        height: readAttribute(tag, 'height'),
    }));
}

function readAttribute(tag, name) {
    const match = tag.match(new RegExp(`\\s${name}="([\\d.]+)"`));
    assert.ok(match, `Missing card ${name}: ${tag}`);
    return Number(match[1]);
}

function assertRowsFit(cards) {
    for (let i = 0; i < cards.length; i += 2) {
        const [left, right] = cards.slice(i, i + 2);
        assert.equal(left.x, padding);
        assert.ok(left.y + left.height <= IMAGE_HEIGHT - padding);
        const rowEnd = right ? right.x + right.width : left.x + left.width;
        assert.equal(rowEnd, IMAGE_WIDTH - padding, 'Right edge must retain the canvas padding');

        if (right) {
            assert.equal(left.width, right.width);
            assert.equal(right.x, left.x + left.width + gap);
            assert.equal(right.y, left.y);
            assert.equal(right.height, left.height);
        }
    }
}
