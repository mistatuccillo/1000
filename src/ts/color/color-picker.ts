import { Color } from "./color";

export type EPaletteMode = "generated" | "random" | "custom";

abstract class ColorPicker {
    public static highContrastMode: boolean = false;
    public static darkMode: boolean = false;
    public static usePalette: boolean = true;

    private static readonly MIN_COLOR_QUANTITY: number = 1;
    private static readonly MAX_COLOR_QUANTITY: number = 256;
    private static palette: Color[] = [];
    private static currentColorQuantity: number = 0;
    private static currentMode: EPaletteMode = "generated";
    private static currentSeed: number = 1;
    private static customHexColors: string[] = [];
    private static weights: number[] = [];
    private static randomState: number = 1;
    private static selectionWeights: number[] = [];
    public static similarityThreshold: number = 42;

    public static configure(quantity: number, mode: EPaletteMode, seed: number, customHexColors: string[], weights: number[]): void {
        const safeQuantity = ColorPicker.clampQuantity(quantity);
        const safeSeed = (Math.floor(Math.abs(seed)) || 1) >>> 0;
        const normalizedCustom = customHexColors
            .map((hex: string) => hex.trim())
            .filter((hex: string) => /^#?([0-9a-fA-F]{6})$/.test(hex))
            .slice(0, ColorPicker.MAX_COLOR_QUANTITY)
            .map((hex: string) => hex.charAt(0) === "#" ? hex : "#" + hex);
        const normalizedWeights = weights.map((weight: number) => Math.max(0, weight));

        const signature = [safeQuantity, mode, safeSeed, normalizedCustom.join(","), normalizedWeights.join(",")].join("|");
        const currentSignature = [ColorPicker.currentColorQuantity, ColorPicker.currentMode, ColorPicker.currentSeed,
            ColorPicker.customHexColors.join(","), ColorPicker.weights.join(",")].join("|");
        if (signature === currentSignature && ColorPicker.palette.length > 0) { return; }

        ColorPicker.currentColorQuantity = safeQuantity;
        ColorPicker.currentMode = mode;
        ColorPicker.currentSeed = safeSeed;
        ColorPicker.customHexColors = normalizedCustom;
        ColorPicker.weights = normalizedWeights;
        ColorPicker.randomState = safeSeed;
        ColorPicker.palette = [];
        ColorPicker.selectionWeights = [];

        if (mode === "custom" && normalizedCustom.length > 0) {
            normalizedCustom.forEach((hex: string) => ColorPicker.palette.push(ColorPicker.hexToColor(hex)));
        } else {
            for (let i = 0; i < safeQuantity; i++) {
                if (mode === "random") {
                    const hue = ColorPicker.nextRandom() * 360;
                    const saturation = 0.48 + ColorPicker.nextRandom() * 0.42;
                    const lightness = 0.36 + ColorPicker.nextRandom() * 0.34;
                    ColorPicker.palette.push(ColorPicker.hslToRgb(hue, saturation, lightness));
                } else {
                    const hue = (360 * i) / safeQuantity;
                    ColorPicker.palette.push(ColorPicker.hslToRgb(hue, 0.7, 0.5));
                }
            }
        }

        for (let i = 0; i < ColorPicker.palette.length; i++) {
            const weight = normalizedWeights[i];
            ColorPicker.selectionWeights.push(weight === undefined ? 1 : weight);
        }
        if (ColorPicker.selectionWeights.every((weight: number) => weight <= 0)) {
            ColorPicker.selectionWeights = ColorPicker.palette.map(() => 1);
        }
    }

    public static setColorQuantity(quantity: number): void {
        if (ColorPicker.palette.length === 0) {
            ColorPicker.configure(quantity, "generated", 1, [], []);
        } else if (ColorPicker.currentMode !== "custom" && quantity !== ColorPicker.currentColorQuantity) {
            ColorPicker.configure(quantity, ColorPicker.currentMode, ColorPicker.currentSeed, ColorPicker.customHexColors, ColorPicker.weights);
        }
    }

    public static resetSequence(): void {
        ColorPicker.randomState = ColorPicker.currentSeed;
    }

    public static getPaletteHex(): string[] {
        return ColorPicker.palette.map((color: Color) => color.toString());
    }

    public static getDisplayColor(itemColor: Color, itemNestingLevel: number): Color {
        if (ColorPicker.highContrastMode) {
            return (itemNestingLevel % 2 === +ColorPicker.darkMode) ? Color.WHITE : Color.BLACK;
        }
        return itemColor;
    }

    public static getRandomColorFromPalette(): Color {
        if (ColorPicker.palette.length === 0) { ColorPicker.configure(12, "generated", 1, [], []); }
        let totalWeight = 0;
        ColorPicker.selectionWeights.forEach((weight: number) => totalWeight += weight);
        if (totalWeight <= 0) { return ColorPicker.palette[Math.floor(ColorPicker.nextRandom() * ColorPicker.palette.length)]; }
        let choice = ColorPicker.nextRandom() * totalWeight;
        for (let i = 0; i < ColorPicker.palette.length; i++) {
            choice -= ColorPicker.selectionWeights[i] || 0;
            if (choice < 0) { return ColorPicker.palette[i]; }
        }
        return ColorPicker.palette[ColorPicker.palette.length - 1];
    }

    public static areColorsSimilar(first: Color, second: Color): boolean {
        const dr = first.r - second.r;
        const dg = first.g - second.g;
        const db = first.b - second.b;
        return Math.sqrt(dr * dr + dg * dg + db * db) <= ColorPicker.similarityThreshold;
    }

    public static getDifferentColorFromPalette(colorToAvoid: Color): Color {
        if (ColorPicker.palette.length === 0) {
            ColorPicker.configure(12, "generated", 1, [], []);
        }
        const candidates: number[] = [];
        for (let i = 0; i < ColorPicker.palette.length; i++) {
            if (ColorPicker.palette[i].toString() !== colorToAvoid.toString()) { candidates.push(i); }
        }
        const pool = candidates.length > 0 ? candidates : ColorPicker.palette.map((_color: Color, index: number) => index);
        let totalWeight = 0;
        pool.forEach((index: number) => totalWeight += ColorPicker.selectionWeights[index] || 0);
        if (totalWeight <= 0) { return ColorPicker.palette[pool[Math.floor(ColorPicker.nextRandom() * pool.length)]]; }
        let choice = ColorPicker.nextRandom() * totalWeight;
        for (const index of pool) {
            choice -= ColorPicker.selectionWeights[index] || 0;
            if (choice < 0) { return ColorPicker.palette[index]; }
        }
        return ColorPicker.palette[pool[pool.length - 1]];
    }

    private static clampQuantity(quantity: number): number {
        return Math.max(ColorPicker.MIN_COLOR_QUANTITY, Math.min(ColorPicker.MAX_COLOR_QUANTITY, Math.round(quantity)));
    }

    private static nextRandom(): number {
        // Mulberry32: deterministic pseudo-random sequence from the selected seed.
        let t = ColorPicker.randomState += 0x6D2B79F5;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    }

    private static hexToColor(hex: string): Color {
        const value = hex.replace("#", "");
        return new Color(parseInt(value.substr(0, 2), 16), parseInt(value.substr(2, 2), 16), parseInt(value.substr(4, 2), 16));
    }

    private static hslToRgb(hue: number, saturation: number, lightness: number): Color {
        const normalizedHue = ((hue % 360) + 360) % 360 / 360;
        const q = lightness < 0.5 ? lightness * (1 + saturation) : lightness + saturation - lightness * saturation;
        const p = 2 * lightness - q;
        const hueToChannel = (t: number): number => {
            let channelHue = t;
            if (channelHue < 0) { channelHue += 1; }
            if (channelHue > 1) { channelHue -= 1; }
            if (channelHue < 1 / 6) { return p + (q - p) * 6 * channelHue; }
            if (channelHue < 1 / 2) { return q; }
            if (channelHue < 2 / 3) { return p + (q - p) * (2 / 3 - channelHue) * 6; }
            return p;
        };
        return new Color(
            Math.round(255 * hueToChannel(normalizedHue + 1 / 3)),
            Math.round(255 * hueToChannel(normalizedHue)),
            Math.round(255 * hueToChannel(normalizedHue - 1 / 3)),
        );
    }
}

export { ColorPicker };
