let orsRouteLine = null;
const ORS_API_KEY = "eyJvcmciOiI1YjNjZTM1OTc4NTExMTAwMDFjZjYyNDgiLCJpZCI6ImIzNzE0Y2JlNjA3YzQzYzc5NjBiNzMwOTNlYTAzNzI4IiwiaCI6Im11cm11cjY0In0=";

async function showORSRoute(destinationLocation) {
    clearORSRoute();

    const url = "https://api.openrouteservice.org/v2/directions/foot-walking/geojson";

    const requestBody = {
        coordinates: [
            [startLocation.lng, startLocation.lat],
            [destinationLocation.lng, destinationLocation.lat]
        ],
        options: {
            avoid_polygons: getAvoidOutsideBoundaryGeometry()
        }
    };

    const response = await fetch(url, {
        method: "POST",
        headers: {
            "Authorization": ORS_API_KEY,
            "Content-Type": "application/json"
        },
        body: JSON.stringify(requestBody)
    });

    const data = await response.json();
    const coordinates = data.features[0].geometry.coordinates;
    const routePath = coordinates.map(function (coord) {
        return {
            lat: coord[1],
            lng: coord[0]
        };
    });

    const isWithinBoundary = isRouteWithinBoundary(routePath);

    orsRouteLine = new google.maps.Polyline({
        path: routePath,
        map: map,
        strokeWeight: 4,
        strokeOpacity: 0.9,
        strokeColor: isWithinBoundary ? "blue" : "#dc3545"
    });

    const bounds = new google.maps.LatLngBounds();

    routePath.forEach(function (point) {
        bounds.extend(point);
    });

    map.fitBounds(bounds);

    const summary = data.features[0].properties.summary;

    const distanceKm = (summary.distance / 1000).toFixed(2);
    const durationMin = Math.round(summary.duration / 60);

    if (isWithinBoundary) {
        document.getElementById("routeInfo").innerHTML =
            `Distance: ${distanceKm} km<br>Estimated Time: ${durationMin} min<br><span style="color: green;">Route is within the boundary.</span>`;
    } else {
        document.getElementById("routeInfo").innerHTML =
            `Distance: ${distanceKm} km<br>Estimated Time: ${durationMin} min<br><span style="color: red;">Route goes outside the boundary.</span>`;
    }
}

function clearORSRoute() {
    if (orsRouteLine) {
        orsRouteLine.setMap(null);
        orsRouteLine = null;
    }
}

function isRouteWithinBoundary(routePath) {
    const boundaryFeature = boundaryPolygon.type === "FeatureCollection"
        ? boundaryPolygon.features[0]
        : boundaryPolygon;
    
    const bufferedBoundary = turf.buffer(boundaryFeature, 0.02, { units: 'kilometers' });

    let outsidePoints = [];

    routePath.forEach(function (point) {
        const turfPoint = turf.point([point.lng, point.lat]);
        const isInside = turf.booleanPointInPolygon(turfPoint, bufferedBoundary);
        if (!isInside) {
            outsidePoints.push(point);
        }
    });

    const outsidePercentage = (outsidePoints.length / routePath.length) * 100;

    return outsidePercentage <= 5;
}

function stripAltitudeFromCoordinates(coords) {
    if (typeof coords[0] === "number") {
        return [coords[0], coords[1]];
    }

    return coords.map(stripAltitudeFromCoordinates);
}

function getBoundaryFeature2D() {
    const boundaryFeature = boundaryPolygon.type === "FeatureCollection"
        ? boundaryPolygon.features[0]
        : boundaryPolygon;

    return {
        type: "Feature",
        properties: {},
        geometry: {
            type: boundaryFeature.geometry.type,
            coordinates: stripAltitudeFromCoordinates(boundaryFeature.geometry.coordinates)
        }
    };
}

function getAvoidOutsideBoundaryGeometry() {
    const cleanBoundary = getBoundaryFeature2D();
    const bbox = turf.bbox(cleanBoundary);
    const padding = 0.02;

    const outerBox = turf.bboxPolygon([
        bbox[0] - padding,
        bbox[1] - padding,
        bbox[2] + padding,
        bbox[3] + padding
    ]);

    const outsideArea = turf.difference(outerBox, cleanBoundary);
    return outsideArea.geometry;
}
