// Towns drawn on the world map inside the US, and the highways between them. Labs are placed in
// these states (one lab a state), so the map shows them among real places.

export interface MapCity {
  name: string;
  lon: number;
  lat: number;
  big?: boolean; // shown from further out
}

export const US_CITIES: MapCity[] = [
  { name: "Seattle", lon: -122.33, lat: 47.61, big: true },
  { name: "Portland", lon: -122.68, lat: 45.52 },
  { name: "Boise", lon: -116.2, lat: 43.62 },
  { name: "Sacramento", lon: -121.49, lat: 38.58 },
  { name: "San Francisco", lon: -122.42, lat: 37.77, big: true },
  { name: "Reno", lon: -119.81, lat: 39.53 },
  { name: "Los Angeles", lon: -118.24, lat: 34.05, big: true },
  { name: "San Diego", lon: -117.16, lat: 32.72 },
  { name: "Las Vegas", lon: -115.14, lat: 36.17 },
  { name: "Phoenix", lon: -112.07, lat: 33.45, big: true },
  { name: "Tucson", lon: -110.97, lat: 32.22 },
  { name: "Salt Lake City", lon: -111.89, lat: 40.76 },
  { name: "Helena", lon: -112.03, lat: 46.59 },
  { name: "Cheyenne", lon: -104.82, lat: 41.14 },
  { name: "Denver", lon: -104.99, lat: 39.74, big: true },
  { name: "Albuquerque", lon: -106.65, lat: 35.08 },
  { name: "El Paso", lon: -106.49, lat: 31.76 },
  { name: "Bismarck", lon: -100.78, lat: 46.81 },
  { name: "Rapid City", lon: -103.23, lat: 44.08 },
  { name: "Omaha", lon: -95.93, lat: 41.26 },
  { name: "Kansas City", lon: -94.58, lat: 39.1 },
  { name: "Wichita", lon: -97.34, lat: 37.69 },
  { name: "Oklahoma City", lon: -97.52, lat: 35.47 },
  { name: "Dallas", lon: -96.8, lat: 32.78, big: true },
  { name: "Austin", lon: -97.74, lat: 30.27 },
  { name: "Houston", lon: -95.37, lat: 29.76, big: true },
  { name: "San Antonio", lon: -98.49, lat: 29.42 },
  { name: "Minneapolis", lon: -93.27, lat: 44.98, big: true },
  { name: "Des Moines", lon: -93.61, lat: 41.59 },
  { name: "St. Louis", lon: -90.2, lat: 38.63 },
  { name: "Memphis", lon: -90.05, lat: 35.15 },
  { name: "New Orleans", lon: -90.07, lat: 29.95 },
  { name: "Chicago", lon: -87.63, lat: 41.88, big: true },
  { name: "Milwaukee", lon: -87.91, lat: 43.04 },
  { name: "Detroit", lon: -83.05, lat: 42.33 },
  { name: "Indianapolis", lon: -86.16, lat: 39.77 },
  { name: "Nashville", lon: -86.78, lat: 36.16 },
  { name: "Birmingham", lon: -86.8, lat: 33.52 },
  { name: "Atlanta", lon: -84.39, lat: 33.75, big: true },
  { name: "Jacksonville", lon: -81.66, lat: 30.33 },
  { name: "Orlando", lon: -81.38, lat: 28.54 },
  { name: "Miami", lon: -80.19, lat: 25.76, big: true },
  { name: "Charlotte", lon: -80.84, lat: 35.23 },
  { name: "Raleigh", lon: -78.64, lat: 35.78 },
  { name: "Columbus", lon: -83.0, lat: 39.96 },
  { name: "Pittsburgh", lon: -79.99, lat: 40.44 },
  { name: "Washington", lon: -77.04, lat: 38.91, big: true },
  { name: "Philadelphia", lon: -75.17, lat: 39.95 },
  { name: "New York", lon: -74.01, lat: 40.71, big: true },
  { name: "Albany", lon: -73.76, lat: 42.65 },
  { name: "Boston", lon: -71.06, lat: 42.36, big: true },
  { name: "Portland, ME", lon: -70.26, lat: 43.66 },
];

/** Interstates, as pairs of city names. */
export const US_HIGHWAYS: [string, string][] = [
  ["Seattle", "Portland"], ["Portland", "Sacramento"], ["Sacramento", "San Francisco"], ["San Francisco", "Los Angeles"], ["Los Angeles", "San Diego"],
  ["Sacramento", "Reno"], ["Reno", "Salt Lake City"], ["Seattle", "Boise"], ["Boise", "Salt Lake City"], ["Los Angeles", "Las Vegas"], ["Las Vegas", "Salt Lake City"],
  ["Los Angeles", "Phoenix"], ["Phoenix", "Tucson"], ["Tucson", "El Paso"], ["Phoenix", "Albuquerque"], ["El Paso", "San Antonio"], ["San Antonio", "Austin"], ["Austin", "Dallas"],
  ["San Antonio", "Houston"], ["Houston", "New Orleans"], ["Dallas", "Oklahoma City"], ["Albuquerque", "Oklahoma City"], ["Oklahoma City", "Wichita"], ["Wichita", "Kansas City"],
  ["Salt Lake City", "Cheyenne"], ["Cheyenne", "Denver"], ["Denver", "Albuquerque"], ["Denver", "Kansas City"], ["Cheyenne", "Omaha"], ["Helena", "Bismarck"], ["Seattle", "Helena"],
  ["Bismarck", "Minneapolis"], ["Rapid City", "Omaha"], ["Helena", "Rapid City"], ["Omaha", "Des Moines"], ["Des Moines", "Chicago"], ["Kansas City", "St. Louis"], ["St. Louis", "Indianapolis"],
  ["Minneapolis", "Milwaukee"], ["Milwaukee", "Chicago"], ["Chicago", "Detroit"], ["Chicago", "Indianapolis"], ["Indianapolis", "Columbus"], ["Columbus", "Pittsburgh"], ["Pittsburgh", "Philadelphia"],
  ["Detroit", "Columbus"], ["St. Louis", "Memphis"], ["Memphis", "Nashville"], ["Dallas", "Memphis"], ["Memphis", "New Orleans"], ["Nashville", "Atlanta"], ["Birmingham", "Atlanta"], ["New Orleans", "Birmingham"],
  ["Indianapolis", "Nashville"], ["Atlanta", "Charlotte"], ["Charlotte", "Raleigh"], ["Raleigh", "Washington"], ["Washington", "Philadelphia"], ["Philadelphia", "New York"], ["New York", "Boston"],
  ["New York", "Albany"], ["Albany", "Boston"], ["Boston", "Portland, ME"], ["Atlanta", "Jacksonville"], ["Jacksonville", "Orlando"], ["Orlando", "Miami"], ["Houston", "Dallas"],
];

/** States a lab can stand in: the lower 48. */
export const LAB_STATES_EXCLUDED = ["Alaska", "Hawaii", "District of Columbia", "Puerto Rico", "American Samoa", "Guam", "Commonwealth of the Northern Mariana Islands", "United States Virgin Islands"];
