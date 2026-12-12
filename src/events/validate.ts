import type { StockPriceOptions } from '../types/options';
import { StockPriceOptionsError } from '../core/errors';
import { isDateInput, toEpochMs } from '../calendar/dateInput';

function invalid(index: number, problem: string): never {
    throw new StockPriceOptionsError('INVALID_VALUE', 'events', `events[${index}] ${problem}`);
}

function checkTiming(event: Record<string, unknown>, index: number, hasStartDate: boolean): void {
    const { at, date } = event;
    if ((at === undefined) === (date === undefined)) {
        invalid(index, 'must set exactly one of at and date');
    }
    if (at !== undefined && !(typeof at === 'number' && Number.isInteger(at) && at >= 0)) {
        invalid(index, 'at must be a non-negative integer');
    }
    if (date !== undefined) {
        if (!isDateInput(date) || Number.isNaN(toEpochMs(date))) {
            invalid(index, 'date must be a valid Date, epoch milliseconds, or date string');
        }
        if (!hasStartDate) {
            throw new StockPriceOptionsError(
                'CONFLICTING_OPTIONS',
                'events',
                `events[${index}] uses date, which needs startDate`
            );
        }
    }
}

/** Validates the `events` option. */
export function validateEvents(options: StockPriceOptions): void {
    const events: unknown = options.events;
    if (events === undefined) return;
    if (!Array.isArray(events)) {
        throw new StockPriceOptionsError('INVALID_VALUE', 'events', 'events must be an array');
    }

    events.forEach((value: unknown, index) => {
        if (typeof value !== 'object' || value === null) invalid(index, 'must be an object');
        const event = value as Record<string, unknown>;
        checkTiming(event, index, options.startDate !== undefined);

        if (event.type === 'shock') {
            const { change } = event;
            if (!(typeof change === 'number' && Number.isFinite(change) && change > -1)) {
                invalid(index, 'change must be a number greater than -1');
            }
        } else if (event.type === 'halt') {
            const { duration } = event;
            if (!(typeof duration === 'number' && Number.isInteger(duration) && duration > 0)) {
                invalid(index, 'duration must be a positive integer');
            }
        } else {
            invalid(index, "type must be 'shock' or 'halt'");
        }
    });
}
