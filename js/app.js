const DATA_FILE =
    "data/2021/152/0100.json";
 
 
let ionosphereData = null;
 
 
// -----------------------------
// Load data
// -----------------------------
 
async function loadData() {
 
    try {
 
        const response =
            await fetch(DATA_FILE);
 
        if (!response.ok) {
 
            throw new Error(
                `HTTP error: ${response.status}`
            );
 
        }
 
        ionosphereData =
            await response.json();
 
 
        console.log(
            "TUMION data loaded:",
            ionosphereData
        );
 
 
        drawMap();
 
    }
 
    catch (error) {
 
        console.error(
            "Could not load TUMION data:",
            error
        );
 
 
        document.getElementById(
            "epoch"
        ).textContent =
            "Error loading data";
 
    }
 
}
 
 
// -----------------------------
// Draw map
// -----------------------------
 
function drawMap() {
 
    if (!ionosphereData) {
        return;
    }
 
 
    const product =
        document.getElementById(
            "product"
        ).value;
 
 
    const values =
        ionosphereData[product];
 
 
    const grid =
        ionosphereData.grid;
 
 
    const title =
        product === "tec"
            ? "Global VTEC"
            : "Global VTEC RMS";
 
 
    const colorbarTitle =
        product === "tec"
            ? "VTEC [TECU]"
            : "RMS [TECU]";
 
 
    document.getElementById(
        "map-title"
    ).textContent =
        title;
 
 
    document.getElementById(
        "epoch"
    ).textContent =
        ionosphereData.epoch;
 
 
    const trace = {
 
        x:
            grid.longitude_deg,
 
        y:
            grid.latitude_deg,
 
        z:
            values,
 
        type:
            "heatmap",
 
        colorscale:
            "Turbo",
 
        colorbar: {
 
            title:
                colorbarTitle
 
        },
 
        hovertemplate:
 
            "Longitude: %{x:.1f}°<br>" +
 
            "Latitude: %{y:.1f}°<br>" +
 
            `${colorbarTitle}: %{z:.1f}` +
 
            "<extra></extra>"
 
    };
 
 
    const layout = {
 
        xaxis: {
 
            title:
                "Longitude [°]",
 
            range:
                [-180, 180]
 
        },
 
 
        yaxis: {
 
            title:
                "Latitude [°]",
 
            range:
                [-90, 90]
 
        },
 
 
        margin: {
 
            l: 70,
 
            r: 80,
 
            t: 20,
 
            b: 60
 
        }
 
    };
 
 
    Plotly.react(
 
        "tec-map",
 
        [trace],
 
        layout,
 
        {
            responsive:
                true
        }
 
    );
 
}
 
 
// -----------------------------
// Product selector
// -----------------------------
 
document.getElementById(
    "product"
).addEventListener(
 
    "change",
 
    drawMap
 
);
 
 
// -----------------------------
// Start
// -----------------------------
 
loadData();
