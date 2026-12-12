import type { DataType } from '../types';
import { FLOAT_DECIMALS } from '../core/constants';

// Rounds a price to the precision of its data type: whole numbers for 'int',
// FLOAT_DECIMALS places for 'float'.
export function roundToDataType(price: number, dataType: DataType): number {
    if (dataType === 'int') {
        return Math.round(price);
    } else {
        return Number(price.toFixed(FLOAT_DECIMALS));
    }
}
