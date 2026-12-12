import {
    CandlestickSeries,
    createChart,
    HistogramSeries,
    LineSeries,
    type IChartApi,
    type UTCTimestamp
} from 'lightweight-charts';
import {
    getCandles,
    maxDrawdown,
    realizedVolatility,
    StockPriceOptionsError,
    streamPrices,
    type Algorithm,
    type CandleOptions,
    type PriceTick,
    type Scenario,
    type TickSizePreset,
    type Timeframe
} from '../src';
import {
    toLightweightCandleData,
    toLightweightLinePoint,
    toLightweightVolumeData
} from '../src/adapters';
// Internal helper, used here so the volatility shown is annualized like the option.
import { deriveStepsPerYear } from '../src/calendar/stepsPerYear';

const COLORS = {
    up: '#26a69a',
    down: '#ef5350',
    line: '#4f8cff',
    grid: '#262b36',
    text: '#9aa3b5'
};
const VOLUME_COLORS = { up: 'rgba(38, 166, 154, 0.5)', down: 'rgba(239, 83, 80, 0.5)' };
const LIVE_INTERVAL_MS = 250;
const START_DATE = '2026-01-05';
// Seeds drawn when the seed field is empty; any integer works, this keeps them short.
const MAX_RANDOM_SEED = 1_000_000;
// Fields a scenario fills in; they are disabled while one is selected.
const SCENARIO_FIELDS = ['algorithm', 'volatility', 'drift'] as const;

function element<T extends HTMLElement>(id: string): T {
    const found = document.getElementById(id);
    if (!found) throw new Error(`Missing #${id}`);
    return found as T;
}

const form = element<HTMLFormElement>('controls');
const errorBox = element<HTMLParagraphElement>('error');
const liveButton = element<HTMLButtonElement>('live');
const statsList = element<HTMLDListElement>('stats');
const codeBlock = element<HTMLElement>('code');
const chartContainer = element<HTMLDivElement>('chart');

let chart: IChartApi | undefined;
let stopLive: (() => void) | undefined;

function field(name: string): HTMLInputElement | HTMLSelectElement {
    const control = form.elements.namedItem(name);
    if (!(control instanceof HTMLInputElement || control instanceof HTMLSelectElement)) {
        throw new Error(`Missing field ${name}`);
    }
    return control;
}

const numberField = (name: string): number | undefined =>
    field(name).value === '' ? undefined : Number(field(name).value);

/**
 * Reads the form into options, leaving out anything a selected scenario sets. Select
 * values are cast to the option types; the library validates them like any input.
 */
function readOptions(): CandleOptions {
    const scenario = field('scenario').value;
    const tickSize = field('tickSize').value;
    const modelOptions: Partial<CandleOptions> = scenario
        ? { scenario: scenario as Scenario }
        : {
              algorithm: field('algorithm').value as Algorithm,
              volatility: numberField('volatility'),
              drift: numberField('drift')
          };
    return {
        startPrice: numberField('startPrice') ?? Number.NaN,
        length: numberField('length'),
        timeframe: field('timeframe').value as Timeframe,
        startDate: START_DATE,
        seed: numberField('seed') ?? Math.floor(Math.random() * MAX_RANDOM_SEED),
        ...modelOptions,
        ...(field('innovations').value === 'studentT' ? { innovations: 'studentT' } : {}),
        ...(tickSize ? { tickSize: tickSize as TickSizePreset } : {})
    };
}

function showError(error: unknown): void {
    errorBox.hidden = false;
    errorBox.textContent =
        error instanceof StockPriceOptionsError
            ? error.message
            : 'Something went wrong; see the console.';
    if (!(error instanceof StockPriceOptionsError)) console.error(error);
}

function newChart(): IChartApi {
    chart?.remove();
    chart = createChart(chartContainer, {
        autoSize: true,
        layout: { background: { color: 'transparent' }, textColor: COLORS.text },
        grid: { vertLines: { color: COLORS.grid }, horzLines: { color: COLORS.grid } },
        timeScale: { timeVisible: true }
    });
    return chart;
}

function renderStats(entries: [string, string][]): void {
    statsList.replaceChildren(
        ...entries.map(([label, value]) => {
            const item = document.createElement('div');
            const term = document.createElement('dt');
            const detail = document.createElement('dd');
            term.textContent = label;
            detail.textContent = value;
            item.append(term, detail);
            return item;
        })
    );
}

const percent = (ratio: number): string => `${(ratio * 100).toFixed(2)}%`;
const PRICE_FORMAT = new Intl.NumberFormat(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
});
const formatPrice = (price: number): string => PRICE_FORMAT.format(price);

/** Shows the call that reproduces the chart, as a JavaScript object literal. */
function showCode(call: string, options: object): void {
    const literal = JSON.stringify(options, null, 4)
        .replace(/^(\s*)"(\w+)":/gm, '$1$2:')
        .replace(/"([^"\\]*)"/g, "'$1'");
    codeBlock.textContent = `import { ${call} } from 'stockprice-generator';\n\n${call}(${literal});`;
}

function generate(): void {
    stopLive?.();
    errorBox.hidden = true;
    const options = readOptions();
    try {
        const { candles } = getCandles(options);
        const target = newChart();
        target
            .addSeries(CandlestickSeries, {
                upColor: COLORS.up,
                downColor: COLORS.down,
                wickUpColor: COLORS.up,
                wickDownColor: COLORS.down,
                borderVisible: false
            })
            .setData(toLightweightCandleData<UTCTimestamp>(candles));
        target
            .addSeries(HistogramSeries, { priceFormat: { type: 'volume' } }, 1)
            .setData(toLightweightVolumeData<UTCTimestamp>(candles, VOLUME_COLORS));
        target.panes()[1]?.setHeight(90);
        target.timeScale().fitContent();

        const closes = [candles[0]?.open ?? 0, ...candles.map((candle) => candle.close)];
        const first = closes[0] ?? 0;
        const last = closes.at(-1) ?? 0;
        const drawdown = maxDrawdown(closes);
        const positive = closes.every((price) => price > 0);
        renderStats([
            ['Last close', formatPrice(last)],
            ['Total return', first > 0 ? percent(last / first - 1) : 'n/a'],
            [
                'Realized volatility',
                positive && closes.length > 2
                    ? percent(
                          realizedVolatility(
                              closes,
                              deriveStepsPerYear({
                                  timeframe: options.timeframe ?? '1d',
                                  skipWeekends: false
                              })
                          )
                      )
                    : 'n/a'
            ],
            ['Max drawdown', percent(drawdown.drawdown)]
        ]);
        showCode('getCandles', options);
    } catch (error) {
        showError(error);
    }
}

function startLive(): void {
    errorBox.hidden = true;
    // No length: the stream runs until the button stops it.
    const streamOptions = { ...readOptions(), length: undefined, interval: LIVE_INTERVAL_MS };
    let ticks: AsyncGenerator<PriceTick>;
    try {
        ticks = streamPrices(streamOptions);
    } catch (error) {
        showError(error);
        return;
    }
    const series = newChart().addSeries(LineSeries, { color: COLORS.line, lineWidth: 2 });
    let running = true;
    stopLive = () => {
        running = false;
        void ticks.return(undefined);
        stopLive = undefined;
        liveButton.textContent = 'Start live ticks';
    };
    liveButton.textContent = 'Stop live ticks';
    showCode('streamPrices', streamOptions);

    void (async () => {
        let high = -Infinity;
        let low = Infinity;
        for await (const tick of ticks) {
            if (!running) break;
            series.update(toLightweightLinePoint<UTCTimestamp>(tick));
            high = Math.max(high, tick.price);
            low = Math.min(low, tick.price);
            renderStats([
                ['Price', formatPrice(tick.price)],
                ['Ticks', String(tick.tick)],
                ['High', formatPrice(high)],
                ['Low', formatPrice(low)]
            ]);
        }
    })();
}

function syncScenarioFields(): void {
    const scenarioSelected = field('scenario').value !== '';
    for (const name of SCENARIO_FIELDS) field(name).disabled = scenarioSelected;
}

form.addEventListener('submit', (event) => {
    event.preventDefault();
    generate();
});
form.addEventListener('change', (event) => {
    if ((event.target as HTMLElement).getAttribute('name') === 'scenario') syncScenarioFields();
});
liveButton.addEventListener('click', () => {
    if (stopLive) stopLive();
    else startLive();
});

syncScenarioFields();
generate();
