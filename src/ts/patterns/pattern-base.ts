import { Color } from "../color/color";
import { ColorPicker } from "../color/color-picker";

import { Parameters } from "../parameters";

import { Grid } from "../space-grid/grid";

import { IPoint } from "../utils/i-point";
import { ISize } from "../utils/i-size";
import { NumberRange } from "../utils/number-range";

import { IPattern } from "./i-pattern";

const CANVAS_CENTER: IPoint = { x: 0, y: 0 };

const MAX_TEST_ID = 999999999999; // lower (for extra safety) than Number.MAX_SAFE_INTEGER (which is not supported by IE11)
let globalLastTestId = 1;

function generateTestId(): number {
    globalLastTestId = (globalLastTestId + 1) % MAX_TEST_ID;
    return globalLastTestId;
}

interface IPatternResetResult {
    success: boolean;
    nbTries: number;
}

interface ISizeComputationResult {
    size: number;
    isInside: boolean;
}

enum EVisibility {
    VISIBLE = 0,
    OUT_OF_VIEW = 1,
    COVERS_VIEW = 2,
}

abstract class PatternBase {
    /* When an item is too big, it can lead to visual glitches due to float precision issue on GPU.
     *  To avoid this, remove items that are too big. */
    public static readonly MAX_SIZE: number = 1000000;

    private static readonly MAX_SIZE_LOWER: number = 0.75 * PatternBase.MAX_SIZE;
    private static readonly MAX_SIZE_GAP: number = PatternBase.MAX_SIZE - PatternBase.MAX_SIZE_LOWER;

    public static get maxBlendingTime(): number {
        if (Parameters.blending) {
            return 500 / (1 + Parameters.zoomSpeed);
        }
        return 0;
    }

    public readonly center: IPoint;
    public size: number;
    public nestingLevel: number;
    public rawColor: Color;

    private parentItem: PatternBase | null; // used only momentarily during resetting
    private lastTestId: number;
    private initializationTime: number;

    protected constructor() {
        this.center = { x: 0, y: 0 };
        this.size = 0;
        this.nestingLevel = 0;
        this.rawColor = Color.random();
        this.lastTestId = 0;
    }

    public get color(): Color {
        return ColorPicker.getDisplayColor(this.rawColor, this.nestingLevel);
    }

    public zoomIn(zoomCenter: IPoint, zoomFactor: number): void {
        this.center.x = (this.center.x - zoomCenter.x) * zoomFactor + zoomCenter.x;
        this.center.y = (this.center.y - zoomCenter.y) * zoomFactor + zoomCenter.y;
        this.size *= zoomFactor;
    }

    /** @returns the number of tries (regardless of the success of the reset) */
    public reset(domainSize: ISize, grid: Grid, sizeFactor: number, acceptedSizes: NumberRange, allowOverlapping: boolean, backgroundPattern: IPattern, maxTries: number): IPatternResetResult {
        const result: IPatternResetResult = {
            nbTries: 0,
            success: false,
        };

        while (result.nbTries < maxTries && !result.success) {
            this.randomizePosition(domainSize);
            this.parentItem = null;
            if (ColorPicker.usePalette) { this.rawColor = ColorPicker.getRandomColorFromPalette(); }

            const maxSize = sizeFactor * this.computeBiggestSizePossible(grid, acceptedSizes.from, allowOverlapping);
            if (this.isInsideActiveMask(maxSize, domainSize) && acceptedSizes.isInRange(maxSize)) {
                this.size = 2 * Math.floor(0.5 * maxSize); // need to be even to avoid aliasing
                this.initializationTime = performance.now();
                result.success = true;

                const parentNestingLevel: number = (this.parentItem !== null) ? this.parentItem.nestingLevel : backgroundPattern.nestingLevel;
                this.nestingLevel = parentNestingLevel + 1;


            }

            result.nbTries++;
        }

        return result;
    }

    public computeOpacity(time: number, blendTime: number): number {
        if (this.size > PatternBase.MAX_SIZE_LOWER) {
            const r = (this.size - PatternBase.MAX_SIZE_LOWER) / PatternBase.MAX_SIZE_GAP;
            return (r > 1) ? 0 : 1 - r;
        }

        const lifetime = time - this.initializationTime;
        if (lifetime > blendTime) {
            return 1;
        }
        return lifetime / blendTime;
    }

    protected abstract computeBiggestSizePossibleToAvoidPoint(pointToAvoid: IPoint): number;

    protected abstract computeBiggestSizePossibleToAvoidItem(itemsToAvoid: PatternBase, allowOverlapping: boolean): ISizeComputationResult;

    public abstract computeVisibility(domainSize: ISize): EVisibility;

    private computeBiggestSizePossible(grid: Grid, minSizeAllowed: number, allowOverlapping: boolean): number {
        const currentTestId = generateTestId();

        const biggestSizeToAvoidCenter = this.computeBiggestSizePossibleToAvoidPoint(CANVAS_CENTER);
        let rawMaxSize = biggestSizeToAvoidCenter;

        // first, test only existing items that are in the exact same grid cell as us
        const maxDistanceDetectableByExactCell = grid.getDistanceToClosestBorder(this.center);

        const exactCellId = grid.getCellId(this.center);
        const existingItemsFromExactCell = grid.getItemsFromCell(exactCellId.x, exactCellId.y);
        const biggestSizeToAvoidClosestItems = this.computeBiggestSizePossibleToAvoidItems(existingItemsFromExactCell, minSizeAllowed, allowOverlapping, currentTestId);
        rawMaxSize = Math.min(rawMaxSize, biggestSizeToAvoidClosestItems);

        // the closest items were maybe not enough, test items that are a bit further
        if (rawMaxSize >= maxDistanceDetectableByExactCell) {
            const topLeftPoint: IPoint = { x: this.center.x - 0.5 * rawMaxSize, y: this.center.y - 0.5 * rawMaxSize };
            const bottomRightPoint: IPoint = { x: this.center.x + 0.5 * rawMaxSize, y: this.center.y + 0.5 * rawMaxSize };
            const minCellId = grid.getCellId(topLeftPoint);
            const maxCellId = grid.getCellId(bottomRightPoint);

            const additionalItemsToTest = grid.getItemsFromCellsGroup(minCellId.x, minCellId.y, maxCellId.x, maxCellId.y);
            const biggestSizeToAvoidFurtherItems = this.computeBiggestSizePossibleToAvoidItems(additionalItemsToTest, minSizeAllowed, allowOverlapping, currentTestId);
            rawMaxSize = Math.min(rawMaxSize, biggestSizeToAvoidFurtherItems);
        }

        return rawMaxSize;
    }

    private computeBiggestSizePossibleToAvoidItems(itemsToAvoid: PatternBase[], minSizeAllowed: number, allowOverlapping: boolean, currentTestId: number): number {
        let maxSize = 100000;

        for (const item of itemsToAvoid) {
            if (item !== this) {
                const testedAlready = (item.lastTestId === currentTestId);
                if (!testedAlready) {
                    if (maxSize > minSizeAllowed) {
                        const mayNest = allowOverlapping && !ColorPicker.areColorsSimilar(this.rawColor, item.rawColor);
                        const result = this.computeBiggestSizePossibleToAvoidItem(item, mayNest);
                        if (result.size < minSizeAllowed || (!allowOverlapping && result.isInside)) {
                            maxSize = 0;
                        } else if (result.size < maxSize) {
                            maxSize = result.size;

                            if (result.isInside) {
                                this.parentItem = item;
                            }
                        }
                    }
                    item.lastTestId = currentTestId;
                }
            }
        }

        return maxSize;
    }


    private isInsideActiveMask(size: number, domainSize: ISize): boolean {
        const settings = Parameters.compositionSettings;
        if (settings.mask === "none") { return true; }
        const halfX = size / Math.max(1, domainSize.width);
        const halfY = size / Math.max(1, domainSize.height);
        const corners = [
            [this.center.x / (domainSize.width * 0.5) - halfX, this.center.y / (domainSize.height * 0.5) - halfY],
            [this.center.x / (domainSize.width * 0.5) + halfX, this.center.y / (domainSize.height * 0.5) - halfY],
            [this.center.x / (domainSize.width * 0.5) + halfX, this.center.y / (domainSize.height * 0.5) + halfY],
            [this.center.x / (domainSize.width * 0.5) - halfX, this.center.y / (domainSize.height * 0.5) + halfY],
        ];
        const insidePolygon = (px: number, py: number): boolean => {
            let inside = false;
            const points = settings.polygon;
            for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
                const xi = points[i][0]; const yi = points[i][1];
                const xj = points[j][0]; const yj = points[j][1];
                const crosses = ((yi > py) !== (yj > py)) && (px < (xj - xi) * (py - yi) / ((yj - yi) || 0.000001) + xi);
                if (crosses) { inside = !inside; }
            }
            return inside;
        };
        return corners.every((point: number[]) => {
            const x = point[0]; const y = point[1];
            if (settings.mask === "circle") { return x * x + y * y <= 1; }
            if (settings.mask === "diamond") { return Math.abs(x) + Math.abs(y) <= 1.35; }
            if (settings.mask === "horizontal") { return Math.abs(y) <= 0.42; }
            if (settings.mask === "vertical") { return Math.abs(x) <= 0.42; }
            if (settings.mask === "polygon") { return settings.polygon.length >= 3 && insidePolygon(x, y); }
            return true;
        });
    }

    private randomizePosition(domainSize: ISize): void {
        const settings = Parameters.compositionSettings;
        const density = settings.density;
        const focus = settings.focus;
        const mask = settings.mask;
        const insidePolygon = (px: number, py: number): boolean => {
            let inside = false;
            const points = settings.polygon;
            for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
                const xi = points[i][0]; const yi = points[i][1];
                const xj = points[j][0]; const yj = points[j][1];
                const crosses = ((yi > py) !== (yj > py)) && (px < (xj - xi) * (py - yi) / ((yj - yi) || 0.000001) + xi);
                if (crosses) { inside = !inside; }
            }
            return inside;
        };
        let x = 0;
        let y = 0;
        let acceptedPosition = false;
        let fallbackFound = false;
        let fallbackX = 0;
        let fallbackY = 0;
        for (let attempt = 0; attempt < 80; attempt++) {
            let nx = Math.random() * 2 - 1;
            let ny = Math.random() * 2 - 1;
            if (focus === "center") { nx *= 0.45 + Math.random() * 0.55; ny *= 0.45 + Math.random() * 0.55; }
            else if (focus === "left") { nx = -0.5 - Math.random() * 0.5; }
            else if (focus === "right") { nx = 0.5 + Math.random() * 0.5; }
            else if (focus === "top") { ny = -0.5 - Math.random() * 0.5; }
            else if (focus === "bottom") { ny = 0.5 + Math.random() * 0.5; }
            const inMask = mask === "circle" ? (nx * nx + ny * ny <= 1)
                : mask === "diamond" ? (Math.abs(nx) + Math.abs(ny) <= 1.35)
                : mask === "horizontal" ? Math.abs(ny) <= 0.42
                : mask === "vertical" ? Math.abs(nx) <= 0.42
                : mask === "polygon" ? settings.polygon.length >= 3 && insidePolygon(nx, ny)
                : true;
            const centerBias = 1 - Math.min(1, Math.sqrt(nx * nx + ny * ny) / 1.414);
            if (inMask && !fallbackFound) { fallbackX = nx; fallbackY = ny; fallbackFound = true; }
            if (inMask && Math.random() <= (1 - density) + density * centerBias) { x = nx; y = ny; acceptedPosition = true; break; }
        }
        if (!acceptedPosition && fallbackFound) { x = fallbackX; y = fallbackY; }
        else if (!acceptedPosition && mask === "polygon" && settings.polygon.length >= 3) {
            x = settings.polygon.reduce((sum: number, point: number[]) => sum + point[0], 0) / settings.polygon.length;
            y = settings.polygon.reduce((sum: number, point: number[]) => sum + point[1], 0) / settings.polygon.length;
        }
        this.center.x = Math.round(domainSize.width * x * 0.5);
        this.center.y = Math.round(domainSize.height * y * 0.5);
    }
}

export { PatternBase, EVisibility, ISizeComputationResult };
