import { ColorPicker, EPaletteMode } from "./color/color-picker";

import { mainDebugCollisions } from "./debug-collisions";

import { Engine } from "./engine";

import { Parameters } from "./parameters";

import { PlotterCanvas2D } from "./plotter/plotter-canvas-2d";
import { PlotterCanvasWebGL } from "./plotter/plotter-canvas-webgl";
import { PlotterSVG } from "./plotter/plotter-svg";

import * as Statistics from "./statistics/statistics";

import * as Helper from "./utils/helper";

import "./page-interface-generated";

function installColorStudio(): void {
    const host = document.getElementById("control-color-quantity-range-id");
    if (!host || document.getElementById("packing-color-studio")) { return; }

    const panel = document.createElement("div");
    panel.id = "packing-color-studio";
    panel.style.cssText = "display:grid;gap:10px;margin-top:12px;padding:12px;border:1px solid rgba(127,127,127,.35);border-radius:8px;";
    panel.innerHTML = `
      <strong>COLOR STUDIO</strong>
      <label style="display:grid;gap:5px;font-size:12px;">Color mode
        <select id="packing-color-mode" style="padding:7px;border-radius:5px;"><option value="generated">Generated palette</option><option value="random">Random colors</option><option value="custom">Custom RGB palette</option></select>
      </label>
      <label style="display:grid;gap:5px;font-size:12px;">Custom RGB values — one color per line: R, G, B (0–255)
        <textarea id="packing-custom-rgb" rows="4" placeholder="230, 57, 70&#10;244, 162, 97&#10;38, 70, 83" style="width:100%;box-sizing:border-box;padding:7px;border-radius:5px;resize:vertical;"></textarea>
      </label>
      <label style="display:grid;gap:5px;font-size:12px;">Color weights (optional; same order as RGB rows)
        <input id="packing-color-weights" type="text" placeholder="3, 2, 1" style="padding:7px;border-radius:5px;">
      </label>
      <label style="display:grid;gap:5px;font-size:12px;">Palette seed
        <input id="packing-palette-seed" type="number" min="1" step="1" value="1" style="padding:7px;border-radius:5px;">
      </label>
      <label style="display:grid;gap:5px;font-size:12px;">Color similarity threshold: <output id="packing-threshold-value">42</output>
        <input id="packing-color-threshold" type="range" min="0" max="180" step="1" value="42">
      </label>
      <small>RGB Euclidean distance ≤ threshold: overlapping is blocked. Higher values treat more colors as similar.</small>
      <div style="display:flex;gap:6px;flex-wrap:wrap;"><button type="button" id="packing-randomize">Generate random colors</button><button type="button" id="packing-save">Save preset</button><button type="button" id="packing-load">Load preset</button></div>
      <div id="packing-palette-preview" style="display:grid;grid-template-columns:repeat(8,minmax(0,1fr));gap:4px;"></div>
      <small id="packing-palette-status" aria-live="polite"></small>
      <hr style="width:100%;opacity:.25;">
      <strong>COMPOSITION & MASK</strong>
      <label style="display:grid;gap:5px;font-size:12px;">Density map — center density <output id="packing-density-value">0</output>%
        <input id="packing-density" type="range" min="0" max="100" step="1" value="0">
      </label>
      <label style="display:grid;gap:5px;font-size:12px;">Custom mask
        <select id="packing-mask" style="padding:7px;border-radius:5px;"><option value="none">Full canvas</option><option value="circle">Circle</option><option value="diamond">Diamond</option><option value="horizontal">Horizontal band</option><option value="vertical">Vertical band</option><option value="polygon">Custom polygon</option></select>
      </label>
      <label style="display:grid;gap:5px;font-size:12px;">Custom polygon points (normalized -1 to 1; x,y pairs separated by semicolons)
        <textarea id="packing-mask-polygon" rows="2" style="width:100%;box-sizing:border-box;padding:7px;border-radius:5px;">-0.7,-0.5;0.7,-0.5;0.7,0.5;-0.7,0.5</textarea>
      </label>
      <label style="display:grid;gap:5px;font-size:12px;">Composition focus
        <select id="packing-focus" style="padding:7px;border-radius:5px;"><option value="balanced">Balanced</option><option value="center">Center</option><option value="left">Left</option><option value="right">Right</option><option value="top">Top</option><option value="bottom">Bottom</option></select>
      </label>
      <div style="display:flex;gap:6px;flex-wrap:wrap;"><button type="button" id="packing-reset-composition">Apply composition</button><button type="button" id="packing-export-pdf">Print / Save as PDF</button></div>
      <small>PDF export opens the browser print dialog; choose “Save as PDF”. SVG remains available from the original Download as SVG control.</small>`;
    host.appendChild(panel);

    const el = (id: string): HTMLElement => document.getElementById(id)!;
    const mode = el("packing-color-mode") as HTMLSelectElement;
    const custom = el("packing-custom-rgb") as HTMLTextAreaElement;
    const weightsInput = el("packing-color-weights") as HTMLInputElement;
    const seedInput = el("packing-palette-seed") as HTMLInputElement;
    const threshold = el("packing-color-threshold") as HTMLInputElement;
    const preview = el("packing-palette-preview") as HTMLDivElement;
    const status = el("packing-palette-status") as HTMLElement;
    const quantity = document.getElementById("color-quantity-range-id") as HTMLInputElement;
    const density = el("packing-density") as HTMLInputElement;

    const parseRGB = (): string[] => custom.value.split(/[\n;]+/).map((row: string) => {
        const values = row.trim().split(/[\s,]+/).filter((v: string) => v.length > 0).map((v: string) => Number(v));
        if (values.length !== 3 || values.some((v: number) => !Number.isInteger(v) || v < 0 || v > 255)) { return ""; }
        return "#" + values.map((v: number) => v.toString(16).padStart(2, "0")).join("");
    }).filter((hex: string) => hex.length > 0).slice(0, 256);
    const parseWeights = (): number[] => weightsInput.value.split(/[\s,;]+/).filter((v: string) => v.length > 0).map((v: string) => Number(v));
    const renderPreview = (): void => {
        const palette = ColorPicker.getPaletteHex();
        preview.innerHTML = "";
        palette.forEach((hex: string) => {
            const swatch = document.createElement("span"); swatch.title = hex;
            swatch.style.cssText = `display:block;aspect-ratio:1;background:${hex};border-radius:3px;`;
            preview.appendChild(swatch);
        });
        status.textContent = `${palette.length} colors active · ${mode.value} palette.`;
    };
    const update = (reset: boolean): void => {
        const validColors = parseRGB();
        const count = Math.max(1, Math.min(256, Number(quantity.value) || 12));
        const selectedMode = mode.value as EPaletteMode;
        if (selectedMode === "custom" && validColors.length === 0) { status.textContent = "Enter valid RGB rows, e.g. 230, 57, 70."; return; }
        ColorPicker.configure(count, selectedMode, Number(seedInput.value) || 1, validColors, parseWeights());
        ColorPicker.similarityThreshold = Number(threshold.value);
        (el("packing-threshold-value") as HTMLOutputElement).value = threshold.value;
        renderPreview();
        if (reset) { Parameters.resetScene(); }
    };

    mode.addEventListener("change", () => update(true));
    custom.addEventListener("change", () => update(true));
    weightsInput.addEventListener("change", () => update(true));
    seedInput.addEventListener("change", () => update(true));
    quantity.addEventListener("change", () => update(true));
    threshold.addEventListener("input", () => { ColorPicker.similarityThreshold = Number(threshold.value); (el("packing-threshold-value") as HTMLOutputElement).value = threshold.value; });
    threshold.addEventListener("change", () => update(true));
    el("packing-randomize").addEventListener("click", () => { mode.value = "random"; seedInput.value = String(Math.floor(Math.random() * 2147483646) + 1); update(true); });

    const presetFields = ["packing-color-mode", "packing-custom-rgb", "packing-color-weights", "packing-palette-seed", "packing-color-threshold", "color-quantity-range-id", "packing-density", "packing-mask", "packing-mask-polygon", "packing-focus"];
    const getPreset = (): any => { const data: any = {}; presetFields.forEach((id: string) => { const node = document.getElementById(id) as HTMLInputElement; data[id] = node.value; }); return data; };
    const applyPreset = (data: any): void => { presetFields.forEach((id: string) => { if (data[id] !== undefined) { (document.getElementById(id) as HTMLInputElement).value = data[id]; } }); density.dispatchEvent(new Event("input", { bubbles: true })); update(true); Parameters.resetScene(); };
    el("packing-save").addEventListener("click", () => { try { localStorage.setItem("packing-studio-preset-v3", JSON.stringify(getPreset())); status.textContent = "Color and composition preset saved in this browser."; } catch (_e) { status.textContent = "Unable to save preset."; } });
    el("packing-load").addEventListener("click", () => { try { const raw = localStorage.getItem("packing-studio-preset-v3"); if (!raw) { status.textContent = "No saved preset found."; return; } applyPreset(JSON.parse(raw)); status.textContent = "Preset loaded."; } catch (_e) { status.textContent = "Unable to load preset."; } });

    const compositionIds = ["packing-density", "packing-mask", "packing-mask-polygon", "packing-focus"];
    compositionIds.forEach((id: string) => { el(id).addEventListener("change", () => { (el("packing-density-value") as HTMLOutputElement).value = density.value; Parameters.resetScene(); }); });
    density.addEventListener("input", () => { (el("packing-density-value") as HTMLOutputElement).value = density.value; });
    el("packing-reset-composition").addEventListener("click", () => Parameters.resetScene());
    el("packing-export-pdf").addEventListener("click", () => window.dispatchEvent(new Event("packing-export-pdf-request")));
    update(false);
}

function main(): void {
    installColorStudio();
    const canvasPlotter = Parameters.isWebGLVersion ? new PlotterCanvasWebGL() : new PlotterCanvas2D();

    const engine = new Engine();

    let needToRedraw = true;

    Parameters.addRedrawObserver(() => needToRedraw = true);
    Parameters.addClearObserver(() => {
        engine.reset();
        ColorPicker.resetSequence();
        needToRedraw = true;
    });

    Parameters.addDownloadObserver(() => {
        const svgPlotter = new PlotterSVG(canvasPlotter.size);
        engine.draw(svgPlotter);

        const fileName = "packing.svg";
        const svgString = svgPlotter.export();
        Helper.downloadTextFile(fileName, svgString);
    });

    window.addEventListener("packing-export-pdf-request", () => {
        const svgPlotter = new PlotterSVG(canvasPlotter.size);
        engine.draw(svgPlotter);
        const svgString = svgPlotter.export();
        const printWindow = window.open("", "_blank");
        if (!printWindow) { window.alert("Please allow pop-ups to export PDF."); return; }
        printWindow.document.open();
        printWindow.document.write("<!doctype html><html><head><title>Packing artwork</title><style>html,body{margin:0;padding:0;width:100%;height:100%;}svg{display:block;width:100%;height:100%;object-fit:contain;}@page{size:auto;margin:0;}</style></head><body>" + svgString + "</body></html>");
        printWindow.document.close();
        printWindow.onload = () => printWindow.print();
    });

    let lastRunTime = 0;
    Statistics.initialize();
    engine.reset();
    function mainLoop(time: number): void {
        Statistics.timeSpentInMainLoop.start();

        const deltaTimeInSeconds = 0.001 * (time - lastRunTime);
        lastRunTime = time;

        ColorPicker.setColorQuantity(Parameters.colorQuantity);

        const wantedItemsCount = 1000 * Parameters.quantity;
        engine.setItemsCount(wantedItemsCount);

        Statistics.timeSpentInUpdate.start();
        const updateChangedSomething = engine.udpate(deltaTimeInSeconds, canvasPlotter.size);
        needToRedraw = needToRedraw || updateChangedSomething;
        Statistics.timeSpentInUpdate.stop();

        if (needToRedraw) {
            Statistics.timeSpentInDraw.start();
            const successfulDraw = engine.draw(canvasPlotter);
            Statistics.timeSpentInDraw.stop();

            needToRedraw = !successfulDraw;
        }

        Statistics.timeSpentInMainLoop.stop();
        Statistics.registerFrame();
        requestAnimationFrame(mainLoop);
    }
    requestAnimationFrame(mainLoop);
}

if (Parameters.isInCollisionsDebug) {
    mainDebugCollisions();
} else {
    main();
}
