// ========================================================
// TUMION Web Viewer
// ========================================================


// --------------------------------------------------------
// Files
// --------------------------------------------------------

const INDEX_FILE =
    "data/index.json";


const COASTLINE_FILE =
    "geo/ne_110m_coastline.geojson";


// --------------------------------------------------------
// State
// --------------------------------------------------------

let mapIndex = [];

let currentIndex = 0;

let ionosphereData = null;

let coastlineTrace = null;


let isPlaying = false;

let playTimer = null;


// Default color scale
let colorbarMax = 100;


// Player speed
// 500 ms = 2 maps per second

const PLAY_INTERVAL = 500;


// ========================================================
// Initialization
// ========================================================


async function initialize() {

    try {

        // -----------------------------------------------
        // Index
        // -----------------------------------------------

        await loadIndex();


        console.log(
            "TUMION index loaded:",
            mapIndex.length,
            "maps"
        );


        setupSlider();

        setupControls();


        // -----------------------------------------------
        // Load first ionosphere map
        // -----------------------------------------------

        await loadCurrentMap();


        // -----------------------------------------------
        // Coastlines
        //
        // Coastlines are optional.
        // Failure must not prevent TEC from loading.
        // -----------------------------------------------

        try {

            await loadCoastlines();


            console.log(
                "TUMION coastlines loaded"
            );


            // Draw again with coastlines
            drawMap();

        }

        catch (coastError) {

            console.warn(
                "Coastlines could not be loaded:",
                coastError
            );

        }

    }

    catch (error) {

        console.error(
            "TUMION initialization failed:",
            error
        );


        document.getElementById(
            "epoch"
        ).textContent =
            "Error loading TUMION data";

    }

}


// ========================================================
// Load index.json
// ========================================================


async function loadIndex() {

    const response =
        await fetch(INDEX_FILE);


    if (!response.ok) {

        throw new Error(
            `Could not load index.json: ${response.status}`
        );

    }


    const index =
        await response.json();


    mapIndex =
        index.maps;


    if (
        !Array.isArray(mapIndex) ||
        mapIndex.length === 0
    ) {

        throw new Error(
            "No maps found in index.json"
        );

    }


    console.log(
        `TUMION: ${mapIndex.length} epochs available`
    );

}


// ========================================================
// Load coastlines
// ========================================================


async function loadCoastlines() {

    const response =
        await fetch(COASTLINE_FILE);


    if (!response.ok) {

        throw new Error(
            `Could not load coastlines: ${response.status}`
        );

    }


    const geojson =
        await response.json();


    const lon = [];

    const lat = [];


    for (
        const feature
        of geojson.features
    ) {

        const geometry =
            feature.geometry;


        if (!geometry) {
            continue;
        }


        // -----------------------------------------------
        // LineString
        // -----------------------------------------------

        if (
            geometry.type ===
            "LineString"
        ) {

            addLine(
                geometry.coordinates,
                lon,
                lat
            );

        }


        // -----------------------------------------------
        // MultiLineString
        // -----------------------------------------------

        else if (
            geometry.type ===
            "MultiLineString"
        ) {

            for (
                const line
                of geometry.coordinates
            ) {

                addLine(
                    line,
                    lon,
                    lat
                );

            }

        }


        // -----------------------------------------------
        // Polygon
        // -----------------------------------------------

        else if (
            geometry.type ===
            "Polygon"
        ) {

            for (
                const ring
                of geometry.coordinates
            ) {

                addLine(
                    ring,
                    lon,
                    lat
                );

            }

        }


        // -----------------------------------------------
        // MultiPolygon
        // -----------------------------------------------

        else if (
            geometry.type ===
            "MultiPolygon"
        ) {

            for (
                const polygon
                of geometry.coordinates
            ) {

                for (
                    const ring
                    of polygon
                ) {

                    addLine(
                        ring,
                        lon,
                        lat
                    );

                }

            }

        }

    }


    coastlineTrace = {

        type:
            "scatter",

        mode:
            "lines",

        x:
            lon,

        y:
            lat,

        line: {

            color:
                "rgba(20,20,20,0.85)",

            width:
                1.0

        },

        hoverinfo:
            "skip",

        showlegend:
            false

    };

}


// ========================================================
// Add coastline line
// ========================================================


function addLine(
    coordinates,
    lon,
    lat
) {

    for (
        const coordinate
        of coordinates
    ) {

        lon.push(
            coordinate[0]
        );


        lat.push(
            coordinate[1]
        );

    }


    // Separate individual coastline segments

    lon.push(null);

    lat.push(null);

}


// ========================================================
// Slider setup
// ========================================================


function setupSlider() {

    const slider =
        document.getElementById(
            "time-slider"
        );


    slider.min =
        0;


    slider.max =
        mapIndex.length - 1;


    slider.value =
        currentIndex;


    updateTimeLabel();

}


// ========================================================
// Controls
// ========================================================


function setupControls() {

    const slider =
        document.getElementById(
            "time-slider"
        );


    const product =
        document.getElementById(
            "product"
        );


    const colorbarSelect =
        document.getElementById(
            "colorbar-max"
        );


    const colorbarCustom =
        document.getElementById(
            "colorbar-custom"
        );


    // ----------------------------------------------------
    // Time slider
    // ----------------------------------------------------

    slider.addEventListener(

        "input",

        async event => {

            currentIndex =
                Number(
                    event.target.value
                );


            await loadCurrentMap();

        }

    );


    // ----------------------------------------------------
    // Previous
    // ----------------------------------------------------

    document.getElementById(
        "previous"
    ).addEventListener(

        "click",

        previousMap

    );


    // ----------------------------------------------------
    // Next
    // ----------------------------------------------------

    document.getElementById(
        "next"
    ).addEventListener(

        "click",

        nextMap

    );


    // ----------------------------------------------------
    // Play / Pause
    // ----------------------------------------------------

    document.getElementById(
        "play"
    ).addEventListener(

        "click",

        togglePlayback

    );


    // ----------------------------------------------------
    // Product: TEC / RMS
    // ----------------------------------------------------

    product.addEventListener(

        "change",

        function () {

            if (
                this.value === "tec"
            ) {

                colorbarMax =
                    100;


                colorbarSelect.value =
                    "100";


                colorbarCustom.style.display =
                    "none";

            }


            else if (
                this.value === "rms"
            ) {

                colorbarMax =
                    10;


                colorbarSelect.value =
                    "10";


                colorbarCustom.style.display =
                    "none";

            }


            drawMap();

        }

    );


    // ----------------------------------------------------
    // Colorbar selector
    // ----------------------------------------------------

    colorbarSelect.addEventListener(

        "change",

        function () {

            if (
                this.value ===
                "custom"
            ) {

                colorbarCustom.style.display =
                    "inline-block";


                colorbarCustom.focus();


                const value =
                    Number(
                        colorbarCustom.value
                    );


                if (
                    Number.isFinite(value) &&
                    value > 0
                ) {

                    colorbarMax =
                        value;

                }

            }

            else {

                colorbarCustom.style.display =
                    "none";


                colorbarMax =
                    Number(
                        this.value
                    );

            }


            drawMap();

        }

    );


    // ----------------------------------------------------
    // Custom colorbar maximum
    // ----------------------------------------------------

    colorbarCustom.addEventListener(

        "input",

        function () {

            const value =
                Number(
                    this.value
                );


            if (
                Number.isFinite(value) &&
                value > 0
            ) {

                colorbarMax =
                    value;


                drawMap();

            }

        }

    );

}


// ========================================================
// Load current epoch
// ========================================================


async function loadCurrentMap() {

    const item =
        mapIndex[currentIndex];


    if (!item) {

        throw new Error(
            `No map found for index ${currentIndex}`
        );

    }


    // index.json uses "path"

    const path =
        "data/" + item.path;


    console.log(
        "Loading TUMION map:",
        path
    );


    const response =
        await fetch(path);


    if (!response.ok) {

        throw new Error(
            `Could not load ${path}: ${response.status}`
        );

    }


    ionosphereData =
        await response.json();


    console.log(
        "TUMION map loaded:",
        item.map_number,
        item.epoch
    );


    document.getElementById(
        "time-slider"
    ).value =
        currentIndex;


    document.getElementById(
        "map-number"
    ).innerHTML =

        "<strong>Map:</strong> " +

        item.map_number +

        " / " +

        mapIndex.length;


    updateTimeLabel();

    drawMap();

}


// ========================================================
// Draw map
// ========================================================


function drawMap() {

    if (!ionosphereData) {
        return;
    }


    // ----------------------------------------------------
    // Selected product
    // ----------------------------------------------------

    const product =
        document.getElementById(
            "product"
        ).value;


    const values =
        ionosphereData[product];


    const grid =
        ionosphereData.grid;


    if (!values) {

        console.error(
            `Product '${product}' is not available`
        );

        return;

    }


    if (!grid) {

        console.error(
            "Grid information is missing"
        );

        return;

    }


    // ----------------------------------------------------
    // Labels
    // ----------------------------------------------------

    const isTEC =
        product === "tec";


    const title =
        isTEC
            ? "Global VTEC"
            : "Global VTEC RMS";


    const unitTitle =
        isTEC
            ? "VTEC [TECU]"
            : "RMS [TECU]";


    document.getElementById(
        "map-title"
    ).textContent =
        title;


    document.getElementById(
        "epoch"
    ).textContent =
        formatEpoch(
            ionosphereData.epoch
        );

    const isMobile =
        window.innerWidth <= 750;
    // ----------------------------------------------------
    // Heatmap
    // ----------------------------------------------------

    const heatmap = {

        type:
            "heatmap",


        x:
            grid.longitude_deg,


        y:
            grid.latitude_deg,


        z:
            values,


        colorscale:
            "Viridis",


        // -----------------------------------------------
        // FIXED COLOR SCALE
        // -----------------------------------------------

        zmin:
            0,


        zmax:
            colorbarMax,


        zauto:
            false,


        // Remove this if you prefer the original
        // pixelated IONEX grid.

        zsmooth:
            "best",


        colorbar: {

            title: {
                text: unitTitle
            },

            thickness:
                isMobile ? 12 : 18,

            len:
                isMobile ? 0.75 : 1.0,

            tickfont: {
                size: isMobile ? 10 : 12
            }

        },


        hovertemplate:

            "Longitude: %{x:.1f}°<br>" +

            "Latitude: %{y:.1f}°<br>" +

            `${unitTitle}: %{z:.1f}` +

            "<extra></extra>"

    };


    // ----------------------------------------------------
    // Trace order
    //
    // Heatmap first
    // Coastlines second
    // -> Coastlines are on top
    // ----------------------------------------------------

    const traces =
        [heatmap];


    if (coastlineTrace) {

        traces.push(
            coastlineTrace
        );

    }


    // ----------------------------------------------------
    // Layout
    // ----------------------------------------------------

    const layout = {

        xaxis: {

            title: {
                text: isMobile
                    ? ""
                    : "Longitude [°]"
            },


            range:
                [-180, 180],


            dtick:
                isMobile ? 60 : 30,

            tickfont: {
                size: isMobile ? 10 : 12
            },


            showgrid:
                true,


            gridcolor:
                "rgba(0,0,0,0.15)",


            zeroline:
                false

        },


        yaxis: {

            title: {
                text: isMobile
                    ? ""
                    : "Latitude [°]"
            },


            range:
                [-90, 90],


            dtick:
                isMobile ? 30 : 30,

            tickfont: {
                size: isMobile ? 10 : 12
            },


            showgrid:
                true,


            gridcolor:
                "rgba(0,0,0,0.15)",


            zeroline:
                false

        },


        margin: {

            l:
                isMobile ? 48 : 70,

            r:
                isMobile ? 60 : 100,

            t:
                isMobile ? 10 : 20,

            b:
                isMobile ? 45 : 60

        },

        plot_bgcolor:
            "white",


        paper_bgcolor:
            "white"

    };


    // ----------------------------------------------------
    // Render
    // ----------------------------------------------------

    Plotly.react(

        "tec-map",

        traces,

        layout,

        {
            responsive: true,

            displaylogo: false,

            displayModeBar:
                isMobile ? false : "hover"
        }

    );

}


// ========================================================
// Previous epoch
// ========================================================


async function previousMap() {

    if (
        currentIndex > 0
    ) {

        currentIndex--;

    }

    else {

        currentIndex =
            mapIndex.length - 1;

    }


    await loadCurrentMap();

}


// ========================================================
// Next epoch
// ========================================================


async function nextMap() {

    if (
        currentIndex <
        mapIndex.length - 1
    ) {

        currentIndex++;

    }

    else {

        currentIndex =
            0;

    }


    await loadCurrentMap();

}


// ========================================================
// Playback
// ========================================================


function togglePlayback() {

    if (isPlaying) {

        stopPlayback();

    }

    else {

        startPlayback();

    }

}


// ========================================================
// Start playback
// ========================================================


function startPlayback() {

    isPlaying =
        true;


    document.getElementById(
        "play"
    ).innerHTML =
        "&#10074;&#10074; Pause";


    playTimer =
        setInterval(

            async () => {

                // Avoid starting another request while
                // the previous one is still pending.

                if (
                    startPlayback.busy
                ) {
                    return;
                }


                startPlayback.busy =
                    true;


                try {

                    await nextMap();

                }

                catch (error) {

                    console.error(
                        "Playback error:",
                        error
                    );


                    stopPlayback();

                }

                finally {

                    startPlayback.busy =
                        false;

                }

            },

            PLAY_INTERVAL

        );

}


// ========================================================
// Stop playback
// ========================================================


function stopPlayback() {

    isPlaying =
        false;


    document.getElementById(
        "play"
    ).innerHTML =
        "&#9654; Play";


    if (playTimer) {

        clearInterval(
            playTimer
        );


        playTimer =
            null;

    }

}


// ========================================================
// Time label
// ========================================================


function updateTimeLabel() {

    if (
        mapIndex.length === 0
    ) {

        return;

    }


    const epoch =
        new Date(
            mapIndex[currentIndex].epoch
        );


    const date =
        epoch.toLocaleDateString(

            "en-GB",

            {

                timeZone:
                    "UTC",

                year:
                    "numeric",

                month:
                    "2-digit",

                day:
                    "2-digit"

            }

        );


    const time =
        epoch.toLocaleTimeString(

            "en-GB",

            {

                timeZone:
                    "UTC",

                hour:
                    "2-digit",

                minute:
                    "2-digit",

                hour12:
                    false

            }

        );


    document.getElementById(
        "time-label"
    ).textContent =

        date +
        " " +
        time +
        " UTC";

}


// ========================================================
// Format epoch
// ========================================================


function formatEpoch(
    epochString
) {

    const epoch =
        new Date(
            epochString
        );


    return epoch.toLocaleString(

        "en-GB",

        {

            timeZone:
                "UTC",

            year:
                "numeric",

            month:
                "short",

            day:
                "2-digit",

            hour:
                "2-digit",

            minute:
                "2-digit",

            second:
                "2-digit",

            hour12:
                false

        }

    ) + " UTC";

}


// ========================================================
// Start TUMION
// ========================================================


initialize();
