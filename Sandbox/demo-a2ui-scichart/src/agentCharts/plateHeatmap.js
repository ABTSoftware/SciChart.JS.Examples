// Written by Claude (Opus 5.5) in answer to: "Show the temperature field over the plate as a heatmap with a colour legend."
// It runs inside an A2UI McpApp sandbox: SciChart.js is the global `SciChart`, the data is in
// window.DATA, and window.chartReady(surface) is a hook the
// page provides (a no-op in the scripted demo). See sandboxChart.ts.
(async () => {
    const {
        SciChartSurface,
        NumericAxis,
        UniformHeatmapDataSeries,
        UniformHeatmapRenderableSeries,
        HeatmapColorMap,
        HeatmapLegend,
        ZoomPanModifier,
        ZoomExtentsModifier,
        MouseWheelZoomModifier,
        SciChartJsNavyTheme,
    } = SciChart;

    SciChartSurface.loadWasmFromCDN();

    const z = window.DATA.z;
    const nRows = z.length;
    const nCols = z[0].length;

    // Data range for colour map
    let zMin = Infinity, zMax = -Infinity;
    for (let y = 0; y < nRows; y++) {
        for (let x = 0; x < nCols; x++) {
            const v = z[y][x];
            if (Number.isFinite(v)) {
                if (v < zMin) zMin = v;
                if (v > zMax) zMax = v;
            }
        }
    }
    if (!Number.isFinite(zMin)) { zMin = 0; zMax = 1; }
    if (zMin === zMax) { zMin -= 0.5; zMax += 0.5; }

    // Sequential temperature palette (cool -> hot)
    const gradientStops = [
        { offset: 0, color: "#000004" },
        { offset: 0.2, color: "#3B0F70" },
        { offset: 0.4, color: "#8C2981" },
        { offset: 0.6, color: "#DE4968" },
        { offset: 0.8, color: "#FE9F6D" },
        { offset: 1, color: "#FCFDBF" },
    ];

    // Layout: main chart + legend column
    const root = document.getElementById("chart");
    root.innerHTML = "";
    root.style.position = "relative";
    const mainDiv = document.createElement("div");
    mainDiv.id = "chart-main";
    mainDiv.style.cssText = "position:absolute;left:0;top:0;bottom:0;right:110px;";
    const legendDiv = document.createElement("div");
    legendDiv.id = "chart-legend";
    legendDiv.style.cssText = "position:absolute;right:0;top:0;bottom:0;width:110px;";
    root.appendChild(mainDiv);
    root.appendChild(legendDiv);

    const theme = new SciChartJsNavyTheme();

    const { sciChartSurface, wasmContext } = await SciChartSurface.create(mainDiv, {
        theme,
        title: "Plate temperature field (°C)",
        titleStyle: { fontSize: 18 },
    });

    sciChartSurface.xAxes.add(new NumericAxis(wasmContext, {
        axisTitle: "x (column index)",
        drawMajorGridLines: false,
        drawMinorGridLines: false,
    }));
    sciChartSurface.yAxes.add(new NumericAxis(wasmContext, {
        axisTitle: "y (row index)",
        drawMajorGridLines: false,
        drawMinorGridLines: false,
    }));

    const heatmapDataSeries = new UniformHeatmapDataSeries(wasmContext, {
        xStart: 0,
        xStep: 1,
        yStart: 0,
        yStep: 1,
        zValues: z,
    });

    const heatmapSeries = new UniformHeatmapRenderableSeries(wasmContext, {
        dataSeries: heatmapDataSeries,
        useLinearTextureFiltering: false,
        colorMap: new HeatmapColorMap({
            minimum: zMin,
            maximum: zMax,
            gradientStops,
        }),
    });
    sciChartSurface.renderableSeries.add(heatmapSeries);

    sciChartSurface.chartModifiers.add(
        new ZoomPanModifier({ enableZoom: true }),
        new ZoomExtentsModifier(),
        new MouseWheelZoomModifier()
    );

    // Colour legend
    await HeatmapLegend.create(legendDiv, {
        theme,
        yAxisOptions: {
            isInnerAxis: true,
            axisTitle: "Temperature (°C)",
            labelStyle: { fontSize: 12 },
            majorTickLineStyle: { tickSize: 6, strokeThickness: 1 },
            minorTickLineStyle: { tickSize: 3, strokeThickness: 1 },
        },
        colorMap: {
            minimum: zMin,
            maximum: zMax,
            gradientStops,
        },
    });

    window.chartReady(sciChartSurface);
})();
