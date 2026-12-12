import type { DataType } from '../types';
import { FLOAT_DECIMALS } from '../core/constants';

export function outputType(price: number, dataType: DataType) {
    if (dataType === 'int') {
        return Math.round(price);
    } else {
        return Number(price.toFixed(FLOAT_DECIMALS));
    }
}
