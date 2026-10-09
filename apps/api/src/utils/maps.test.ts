import { test } from "node:test";
import assert from "node:assert/strict";
import {
  CURRENT_LOCATION,
  buildMapsAppUrl,
  buildMapsDirUrl,
  encodePlace,
  resolveMapsRoute,
  travelModeForVehicle
} from "./maps";

const RIDER = { lat: 23.0225, lng: 72.5714 };
const RESTAURANT = { lat: 23.0328, lng: 72.556 };
const CUSTOMER = { lat: 23.0295, lng: 72.5682 };

test("happy path: current -> restaurant waypoint -> customer destination", () => {
  const url = buildMapsDirUrl(RIDER, RESTAURANT, CUSTOMER);
  const query = url.split("?")[1];

  assert.ok(url.startsWith("https://www.google.com/maps/dir/?api=1"));
  assert.ok(query.includes("api=1"));
  assert.ok(query.includes("origin=23.0225,72.5714"));
  assert.ok(query.includes("waypoints=23.0328,72.556"));
  assert.ok(query.includes("destination=23.0295,72.5682"));
  assert.ok(query.includes("travelmode=driving"));
});

test("segment order is origin, then waypoints, then destination", () => {
  const url = buildMapsDirUrl(RIDER, RESTAURANT, CUSTOMER);
  const originAt = url.indexOf("origin=");
  const waypointsAt = url.indexOf("waypoints=");
  const destinationAt = url.indexOf("destination=");

  assert.ok(originAt < waypointsAt, "origin should come before waypoints");
  assert.ok(waypointsAt < destinationAt, "waypoints should come before destination");
});

test("commas inside lat,lng are NOT encoded", () => {
  const url = buildMapsDirUrl(RIDER, RESTAURANT, CUSTOMER);
  assert.ok(url.includes("origin=23.0225,72.5714"));
  assert.ok(!url.includes("origin=23.0225%2C72.5714"));
  assert.ok(!url.includes("%2C72.5714"));
  assert.ok(!url.includes("%2C72.556"));
});

test("travelmode is configurable and never the invalid !3e9", () => {
  const url = buildMapsDirUrl(RIDER, RESTAURANT, CUSTOMER, { travelMode: "walking" });
  assert.ok(url.includes("travelmode=walking"));
  assert.ok(!url.includes("!3e9"));
});

test("GPS unavailable: origin falls back to Current+Location (plus preserved)", () => {
  const url = buildMapsDirUrl(null, RESTAURANT, CUSTOMER);
  assert.ok(url.includes(`origin=${CURRENT_LOCATION}`));
  assert.ok(!url.includes("origin=Current%2BLocation"));
  assert.ok(url.includes("waypoints=23.0328,72.556"));
});

test("missing restaurant coords fall back to its encoded address", () => {
  const address = "CG Road, Navrangpura, Ahmedabad, Gujarat 380009";
  const url = buildMapsDirUrl(RIDER, { address }, CUSTOMER);
  assert.ok(url.includes(`waypoints=${encodeURIComponent(address)}`));
  assert.ok(url.includes("%2C")); // commas in the address are encoded
});

test("missing customer coords fall back to its encoded address", () => {
  const address = "17, Law Garden Road, Ellisbridge, Ahmedabad 380006";
  const url = buildMapsDirUrl(RIDER, RESTAURANT, { address });
  assert.ok(url.includes(`destination=${encodeURIComponent(address)}`));
});

test("long address is URL-encoded correctly", () => {
  const longAddress =
    "Flat 1204, The Grand Residency, Behind Alpha One Mall, Near Vastrapur Lake, " +
    "S.G. Highway, Ahmedabad, Gujarat 380054, India (Landmark: opposite Starbucks)";
  const url = buildMapsDirUrl(RIDER, RESTAURANT, { address: longAddress });
  assert.ok(url.includes(`destination=${encodeURIComponent(longAddress)}`));
  assert.ok(!url.includes(" "), "no raw spaces should appear in the URL");
});

test("identical restaurant and customer avoid a zero-length route", () => {
  const url = buildMapsDirUrl(RIDER, CUSTOMER, CUSTOMER);
  assert.ok(!url.includes("waypoints="), "duplicate stop should be dropped");
  assert.ok(url.includes("destination=23.0295,72.5682"));
});

test("no destination at all throws instead of producing an invalid URL", () => {
  assert.throws(() => buildMapsDirUrl(RIDER, null, null), /destination/i);
});

test("resolveMapsRoute drops a pickup that equals the destination", () => {
  const route = resolveMapsRoute(RIDER, CUSTOMER, CUSTOMER);
  assert.equal(route.waypoint, null);
  assert.equal(route.destination, "23.0295,72.5682");
});

test("buildMapsAppUrl exposes the native deep-link fallback", () => {
  const url = buildMapsAppUrl(RIDER, RESTAURANT, CUSTOMER);
  assert.ok(url.startsWith("comgooglemaps://?"));
  assert.ok(url.includes("saddr=23.0225,72.5714"));
  assert.ok(url.includes("daddr=23.0295,72.5682"));
  assert.ok(url.includes("waypoints=23.0328,72.556"));
  assert.ok(url.includes("directionsmode=driving"));
});

test("encodePlace prefers coordinates over a supplied address", () => {
  assert.equal(encodePlace({ lat: 1.5, lng: 2.5, address: "somewhere" }), "1.5,2.5");
});

test("travelModeForVehicle maps delivery vehicles (not car by default)", () => {
  assert.equal(travelModeForVehicle("Scooter"), "two-wheeler");
  assert.equal(travelModeForVehicle("Motorcycle"), "two-wheeler");
  assert.equal(travelModeForVehicle("Bike"), "two-wheeler");
  assert.equal(travelModeForVehicle("Bicycle"), "bicycling");
  assert.equal(travelModeForVehicle("Car"), "driving");
  assert.equal(travelModeForVehicle(null), "two-wheeler"); // delivery default
});

test("two-wheeler URL uses travelmode=two-wheeler, not car", () => {
  const url = buildMapsDirUrl(RIDER, RESTAURANT, CUSTOMER, {
    travelMode: travelModeForVehicle("Scooter")
  });
  assert.ok(url.includes("travelmode=two-wheeler"));
  assert.ok(!url.includes("travelmode=driving"));
});

test("native app URL downgrades two-wheeler to a scheme-compatible mode", () => {
  const url = buildMapsAppUrl(RIDER, RESTAURANT, CUSTOMER, { travelMode: "two-wheeler" });
  assert.ok(url.includes("directionsmode=driving"));
  assert.ok(url.includes("waypoints=23.0328,72.556"));
});
