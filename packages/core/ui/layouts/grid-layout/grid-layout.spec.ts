import { describe, it, expect } from 'vitest';
import { GridLayout } from '.';
import { View } from '../../core/view';
import { layout } from '../../../utils';

class TestChildView extends View {
	public layoutBounds: { left: number; top: number; right: number; bottom: number } | undefined;

	constructor(
		private desiredWidth = 40,
		private desiredHeight = 20,
	) {
		super();
	}

	public override measure(widthMeasureSpec: number, heightMeasureSpec: number): void {
		const widthMode = layout.getMeasureSpecMode(widthMeasureSpec);
		const heightMode = layout.getMeasureSpecMode(heightMeasureSpec);
		const width = widthMode === layout.EXACTLY ? layout.getMeasureSpecSize(widthMeasureSpec) : this.desiredWidth;
		const height = heightMode === layout.EXACTLY ? layout.getMeasureSpecSize(heightMeasureSpec) : this.desiredHeight;
		this.setMeasuredDimension(width, height);
	}

	public override layout(left: number, top: number, right: number, bottom: number): void {
		this.layoutBounds = { left, top, right, bottom };
	}
}

function measureAndLayout(grid: GridLayout, width: number, height: number): void {
	const widthSpec = layout.makeMeasureSpec(width, layout.EXACTLY);
	const heightSpec = layout.makeMeasureSpec(height, layout.EXACTLY);
	grid.onMeasure(widthSpec, heightSpec);
	grid.onLayout(0, 0, width, height);
}

describe('GridLayout cell index and span normalization', () => {
	it('throws when static getters are called with null or undefined', () => {
		expect(() => GridLayout.getColumn(null as any)).toThrow();
		expect(() => GridLayout.getColumn(undefined as any)).toThrow();
		expect(() => GridLayout.getColumnSpan(null as any)).toThrow();
		expect(() => GridLayout.getRow(null as any)).toThrow();
		expect(() => GridLayout.getRowSpan(null as any)).toThrow();
	});

	it('normalizes undefined, null, non-finite, negative, and fractional values in static getters', () => {
		const view = new TestChildView();

		for (const invalid of [undefined, null, NaN, Infinity, -Infinity, -3]) {
			view.col = invalid as any;
			view.row = invalid as any;
			expect(GridLayout.getColumn(view)).toBe(0);
			expect(GridLayout.getRow(view)).toBe(0);
		}

		for (const invalid of [undefined, null, NaN, Infinity, -Infinity, 0, -2]) {
			view.colSpan = invalid as any;
			view.rowSpan = invalid as any;
			expect(GridLayout.getColumnSpan(view)).toBe(1);
			expect(GridLayout.getRowSpan(view)).toBe(1);
		}

		view.column = undefined as any;
		view.columnSpan = undefined as any;
		expect(GridLayout.getColumn(view)).toBe(0);
		expect(GridLayout.getColumnSpan(view)).toBe(1);

		view.col = 1.9;
		view.row = 2.4;
		view.colSpan = 2.8;
		view.rowSpan = 3.2;
		expect(GridLayout.getColumn(view)).toBe(1);
		expect(GridLayout.getRow(view)).toBe(2);
		expect(GridLayout.getColumnSpan(view)).toBe(2);
		expect(GridLayout.getRowSpan(view)).toBe(3);
	});

	it('converts empty and non-numeric strings to default values without storing NaN', () => {
		const view = new TestChildView();

		view.col = '2' as any;
		view.row = '3' as any;
		view.colSpan = '4' as any;
		view.rowSpan = '5' as any;
		expect(view.col).toBe(2);
		expect(view.row).toBe(3);
		expect(view.colSpan).toBe(4);
		expect(view.rowSpan).toBe(5);

		for (const raw of ['', '   ', 'invalid', '-2', '0x10']) {
			view.col = raw as any;
			view.row = raw as any;
			expect(view.col).toBe(0);
			expect(view.row).toBe(0);
		}

		for (const raw of ['', '   ', 'invalid', '0', '-2', '0x10']) {
			view.colSpan = raw as any;
			view.rowSpan = raw as any;
			expect(view.colSpan).toBe(1);
			expect(view.rowSpan).toBe(1);
		}
	});

	it('measures and lays out without crashing when col is unset during column changes', () => {
		const grid = new GridLayout();
		grid.rows = 'auto,auto,auto';
		grid.columns = '*,auto';

		const first = new TestChildView(40, 20);
		first.row = 0;
		first.col = 0;

		const second = new TestChildView(50, 20);
		second.row = 1;
		second.col = 1;

		grid.addChild(first);
		grid.addChild(second);

		measureAndLayout(grid, 200, 100);
		expect(second.layoutBounds).toEqual({ left: 150, top: 20, right: 200, bottom: 40 });

		grid.columns = '*,75,100,100,60,60,60';
		first.col = undefined as any;
		second.col = undefined as any;

		const third = new TestChildView(30, 20);
		third.row = 2;
		grid.addChild(third);

		expect(() => measureAndLayout(grid, 600, 100)).not.toThrow();
		expect(first.layoutBounds).toEqual({ left: 0, top: 0, right: 145, bottom: 20 });
		expect(second.layoutBounds).toEqual({ left: 0, top: 20, right: 145, bottom: 40 });
		expect(third.layoutBounds).toEqual({ left: 0, top: 40, right: 145, bottom: 60 });
	});

	it('measures and lays out children with NaN, undefined, and fractional indices or spans', () => {
		const grid = new GridLayout();
		grid.rows = '50,50,50';
		grid.columns = '100,100,100';

		const unsetChild = new TestChildView();
		unsetChild.col = NaN;
		unsetChild.row = undefined as any;
		unsetChild.colSpan = NaN;
		unsetChild.rowSpan = undefined as any;

		const fractionalChild = new TestChildView();
		fractionalChild.col = 1.7;
		fractionalChild.row = 1.2;
		fractionalChild.colSpan = 2.9;
		fractionalChild.rowSpan = 1.8;

		grid.addChild(unsetChild);
		grid.addChild(fractionalChild);

		expect(() => measureAndLayout(grid, 300, 150)).not.toThrow();
		expect(unsetChild.layoutBounds).toEqual({ left: 0, top: 0, right: 100, bottom: 50 });
		expect(fractionalChild.layoutBounds).toEqual({ left: 100, top: 50, right: 300, bottom: 100 });
	});

	it('measures and lays out cleanly when no rows or columns are defined and cell properties are unset', () => {
		const grid = new GridLayout();
		const child = new TestChildView();
		child.col = undefined as any;
		child.row = undefined as any;
		child.colSpan = undefined as any;
		child.rowSpan = undefined as any;
		grid.addChild(child);

		expect(() => measureAndLayout(grid, 200, 100)).not.toThrow();
		expect(child.layoutBounds).toEqual({ left: 0, top: 0, right: 200, bottom: 100 });
	});
});
