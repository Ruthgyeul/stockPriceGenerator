import type { DataType } from '../types/options';
import { FLOAT_DECIMALS } from '../core/constants';

/** Decimal places a data type implies when `decimals` is not set. */
export function decimalsForDataType(dataType: DataType): number {
    return dataType === 'int' ? 0 : FLOAT_DECIMALS;
}

/** Rounds a price to a number of decimal places; 0 rounds to whole numbers. */
export function roundToDecimals(price: number, decimals: number): number {
    return decimals === 0 ? Math.round(price) : Number(price.toFixed(decimals));
}
