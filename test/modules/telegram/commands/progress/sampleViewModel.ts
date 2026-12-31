import type {ViewModel} from '#app/modules/telegram/features/progress/template/viewModel.js';

export const sampleViewModel: ViewModel = {
    label: 'KA4 TODAY · Прогрес тіла',
    title: 'Квіт 26 – Груд 31',
    dateRange: '',
    metrics: [
        {
            label: 'Вага',
            value: '77.8 kg',
            delta: '↓ 0.7 kg',
            deltaStatus: 'GOOD',
            trend: [79.1, 78.8, 78.4, 78.2, 77.9, 77.8],
            trendDates: ['Квіт 26', 'Черв 9', 'Лип 12', 'Серп 19', 'Жовт 18', 'Груд 31'],
        },
        {
            label: 'Талія',
            value: '90 cm',
            delta: '↑ 1 cm',
            deltaStatus: 'BAD',
            trend: [89, 88.4, 87.9, 88.2, 89.1, 90],
            trendDates: ['Квіт 26', 'Черв 9', 'Лип 12', 'Серп 19', 'Жовт 18', 'Груд 31'],
        },
        {
            label: 'Груди',
            value: '102 cm',
            delta: 'стабільно',
            deltaStatus: 'GOOD',
            trend: [101.8, 102.1, 101.9, 102, 102.2, 102],
            trendDates: ['Квіт 26', 'Черв 9', 'Лип 12', 'Серп 19', 'Жовт 18', 'Груд 31'],
        },
        {
            label: 'Таз',
            value: '96 cm',
            delta: '↓ 1.5 cm',
            deltaStatus: 'GOOD',
            trend: [97.4, 97.1, 96.9, 96.6, 96.3, 96],
            trendDates: ['Квіт 26', 'Черв 9', 'Лип 12', 'Серп 19', 'Жовт 18', 'Груд 31'],
        },
        {
            label: 'Стегно',
            value: '58.5 cm',
            delta: '↑ 0.5 cm',
            deltaStatus: 'GOOD',
            trend: [58, 58.1, 58.2, 58.3, 58.4, 58.5],
            trendDates: ['Квіт 26', 'Черв 9', 'Лип 12', 'Серп 19', 'Жовт 18', 'Груд 31'],
        },
        {
            label: 'Біцепс',
            value: '35 cm',
            delta: 'стабільно',
            deltaStatus: 'GOOD',
            trend: [34, 34, 35, 35, 35],
            trendDates: ['Квіт 26', 'Черв 9', 'Серп 19', 'Жовт 18', 'Груд 31'],
        },
    ],
    insightTitle: 'Insight',
    insightText:
        'Талія зменшується, поки вага залишається контрольованою. Схоже на рекомпозицію тіла, а не просто схуднення..',
};
