import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { View } from '../../core/view';
import { columnProperty, columnSpanProperty, rowProperty, rowSpanProperty } from './index.android';

class FakeCommonLayoutParams {
	public row = 0;
	public column = 0;
	public rowSpan = 1;
	public columnSpan = 1;
}

function applyNativeValue(property: { setNative: symbol }, value: unknown, existingLp?: FakeCommonLayoutParams): FakeCommonLayoutParams {
	let assigned: FakeCommonLayoutParams | undefined = existingLp;
	const setLayoutParams = vi.fn((lp: FakeCommonLayoutParams) => {
		assigned = lp;
	});
	const target = {
		nativeViewProtected: {
			getLayoutParams: () => assigned ?? null,
			setLayoutParams,
		},
	};

	(View.prototype as any)[property.setNative].call(target, value);
	expect(setLayoutParams).toHaveBeenCalledTimes(1);

	return assigned as FakeCommonLayoutParams;
}

describe('GridLayout Android native cell setters', () => {
	beforeEach(() => {
		const currentOrg = (globalThis as any).org;
		vi.stubGlobal('org', {
			...currentOrg,
			nativescript: {
				...currentOrg?.nativescript,
				widgets: {
					...currentOrg?.nativescript?.widgets,
					CommonLayoutParams: FakeCommonLayoutParams,
				},
			},
		});
	});

	afterEach(() => {
		vi.restoreAllMocks();
		vi.unstubAllGlobals();
	});

	it('normalizes invalid, negative, and fractional row and column values before writing layout params', () => {
		for (const invalid of [undefined, null, NaN, Infinity, -Infinity, -2]) {
			const existing = new FakeCommonLayoutParams();
			existing.row = 3;
			existing.column = 4;

			const rowLp = applyNativeValue(rowProperty, invalid, existing);
			const colLp = applyNativeValue(columnProperty, invalid, existing);
			expect(rowLp.row).toBe(0);
			expect(colLp.column).toBe(0);
		}

		expect(applyNativeValue(rowProperty, 2.9).row).toBe(2);
		expect(applyNativeValue(columnProperty, 1.7).column).toBe(1);
		expect(applyNativeValue(rowProperty, 3).row).toBe(3);
		expect(applyNativeValue(columnProperty, 2).column).toBe(2);
	});

	it('normalizes invalid, non-positive, and fractional rowSpan and colSpan values before writing layout params', () => {
		for (const invalid of [undefined, null, NaN, Infinity, -Infinity, 0, -2, 0.5]) {
			const existing = new FakeCommonLayoutParams();
			existing.rowSpan = 3;
			existing.columnSpan = 4;

			const rowSpanLp = applyNativeValue(rowSpanProperty, invalid, existing);
			const colSpanLp = applyNativeValue(columnSpanProperty, invalid, existing);
			expect(rowSpanLp.rowSpan).toBe(1);
			expect(colSpanLp.columnSpan).toBe(1);
		}

		expect(applyNativeValue(rowSpanProperty, 2.8).rowSpan).toBe(2);
		expect(applyNativeValue(columnSpanProperty, 3.4).columnSpan).toBe(3);
		expect(applyNativeValue(rowSpanProperty, 4).rowSpan).toBe(4);
		expect(applyNativeValue(columnSpanProperty, 2).columnSpan).toBe(2);
	});
});
