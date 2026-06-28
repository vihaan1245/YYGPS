let map;
let boundaryPolygon;
let locations = [];
let selectedMarker = null;

const startLocation = {lat: 41.31535102073311, lng: -72.92498834773588}

// Initializes the map, loads the boundary polygon and locations, and sets up event listeners
async function initMap() {
    map = new google.maps.Map(document.getElementById("map"), {
        center: { lat: 41.3123282, lng: -72.9270387 },
        zoom: 15,
    });

    await loadBoundaryPolygon();
    await loadLocations();
}

// Draws the Mapbox boundary polygon on the map and sets its style
async function loadBoundaryPolygon() {
    const response = await fetch("boundary.geojson");
    boundaryPolygon = await response.json();
    // console.log("Boundary loaded:", boundaryPolygon);

    map.data.addGeoJson(boundaryPolygon);

    map.data.setStyle({
        fillColor: "#6c757d",
        fillOpacity: 0.35,
        strokeWeight: 3,
        strokeColor: "#111111",
    });
}

// Loads the locations from the JSON file, populates the dropdown menu, and sets up the event listener for location selection
async function loadLocations() {
    const response = await fetch("locations.json");
    locations = await response.json();

    const select = document.getElementById("destinationSelect");

    locations.forEach(function (location) {
        const option = document.createElement("option");
        option.value = location.id;
        option.textContent = location.name;
        select.appendChild(option);
    });

    select.addEventListener("change", function () {
        const selectedId = select.value;

        if (selectedId === "") {
            document.getElementById("status").innerHTML = "";
            document.getElementById("routeInfo").innerHTML = "";
            return;
        }

        const selectedLocation = locations.find(function (location) {
            return location.id === selectedId;
        });

        checkLocationBoundary(selectedLocation);
    });
}

// Checks if the selected location is within the boundary polygon, updates the map view, and displays the appropriate status message. If the location is within the boundary, it calls showORSRoute to calculate and display the walking route.
function checkLocationBoundary(location) {
    const point = turf.point([location.lng, location.lat]);
    const boundaryFeature = boundaryPolygon.type === "FeatureCollection"
        ? boundaryPolygon.features[0]
        : boundaryPolygon;

    const isInside = turf.booleanPointInPolygon(point, boundaryFeature);

    map.panTo({
        lat: location.lat,
        lng: location.lng,
    });
    map.setZoom(17);

    if (selectedMarker) {
        selectedMarker.setMap(null);
    }

    selectedMarker = new google.maps.Marker({
        position: {
            lat: location.lat,
            lng: location.lng,
        },
        map: map,
        title: location.name,
    });

    if (isInside) {
        document.getElementById("status").innerHTML =
            `${location.name} is within the YYGS boundary.`;

        document.getElementById("status").className =
            "alert alert-success mt-3";
        showORSRoute(location);

    } else {
        document.getElementById("status").innerHTML =
            `${location.name} is outside the YYGS boundary.`;

        document.getElementById("status").className =
            "alert alert-danger mt-3";
        
        clearORSRoute();
        document.getElementById("routeInfo").innerHTML = "No route shown because this destination is outside the boundary.";
    }
}
