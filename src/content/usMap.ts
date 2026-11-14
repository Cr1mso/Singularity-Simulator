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


/** States a lab can stand in: the lower 48. */
export const LAB_STATES_EXCLUDED = ["Alaska", "Hawaii", "District of Columbia", "Puerto Rico", "American Samoa", "Guam", "Commonwealth of the Northern Mariana Islands", "United States Virgin Islands"];

/** What the land looks like in each state, for the map's colours and the trees around a campus. */
export type Terrain = "desert" | "prairie" | "farmland" | "forest" | "lush" | "jungle" | "tundra" | "ice";

export const TERRAIN: Record<Terrain, { fill: string; pad: string; trees: "palm" | "tree" | "pine" | "few" }> = {
  desert: { fill: "#ecd6a4", pad: "#e3c48f", trees: "palm" }, // sand and scrub
  prairie: { fill: "#e6dba6", pad: "#d9cb8c", trees: "few" }, // dry grass and wheat
  farmland: { fill: "#d5e0a8", pad: "#c5d494", trees: "tree" }, // green fields
  forest: { fill: "#bfd5a0", pad: "#adc78d", trees: "pine" }, // woods and lakes
  lush: { fill: "#c8deaa", pad: "#b7d197", trees: "palm" }, // warm and wet
  jungle: { fill: "#a9cf92", pad: "#98c282", trees: "palm" }, // rainforest
  tundra: { fill: "#dfe3d2", pad: "#d2d7c2", trees: "few" }, // cold and bare
  ice: { fill: "#f3f5f4", pad: "#e8ecec", trees: "few" }, // ice sheets
};

const TERRAIN_STATES: Partial<Record<Terrain, string[]>> = {
  desert: ["California", "Nevada", "Arizona", "New Mexico", "Utah"],
  prairie: ["Texas", "Oklahoma", "Kansas", "Nebraska", "South Dakota", "North Dakota", "Montana", "Wyoming", "Colorado"],
  farmland: ["Iowa", "Illinois", "Indiana", "Ohio", "Missouri", "Kentucky", "Tennessee", "Virginia", "North Carolina", "South Carolina", "Georgia", "Alabama", "Mississippi", "Arkansas", "Maryland", "Delaware", "New Jersey", "Pennsylvania", "West Virginia", "District of Columbia"],
  forest: ["Washington", "Oregon", "Idaho", "Maine", "New Hampshire", "Vermont", "New York", "Massachusetts", "Connecticut", "Rhode Island", "Michigan", "Wisconsin", "Minnesota", "Alaska"],
  lush: ["Florida", "Louisiana", "Hawaii"],
};

export const STATE_TERRAIN: Record<string, Terrain> = Object.fromEntries(
  (Object.entries(TERRAIN_STATES) as [Terrain, string[]][]).flatMap(([t, list]) => list.map((s) => [s, t])),
);

/** The land of every other country on the world map (names as in world-atlas). Anything not listed goes
 * by how far north or south it is (`countryTerrain`). */
const COUNTRY_TERRAIN: Record<Terrain, string[]> = {
  desert: ["W. Sahara", "Mauritania", "Mali", "Niger", "Chad", "Sudan", "Libya", "Egypt", "Algeria", "Tunisia", "Morocco", "Saudi Arabia", "Yemen", "Oman", "United Arab Emirates", "Qatar", "Kuwait", "Iraq", "Jordan", "Syria", "Israel", "Palestine", "Iran", "Afghanistan", "Pakistan", "Turkmenistan", "Uzbekistan", "Australia", "Namibia", "Botswana", "Somalia", "Somaliland", "Djibouti", "Eritrea", "Mexico", "Chile", "Peru"],
  prairie: ["Kazakhstan", "Mongolia", "Kyrgyzstan", "Tajikistan", "Argentina", "Uruguay", "Paraguay", "Bolivia", "South Africa", "Lesotho", "eSwatini", "Zimbabwe", "Zambia", "Kenya", "Tanzania", "Ethiopia", "S. Sudan", "Senegal", "Gambia", "Burkina Faso", "Spain", "Portugal", "Turkey", "Armenia", "Azerbaijan", "Ukraine", "India", "Nepal", "Bhutan", "Angola", "Mozambique", "Malawi", "Madagascar", "Cyprus", "N. Cyprus", "Greece", "Lebanon", "Falkland Is."],
  farmland: ["France", "Germany", "United Kingdom", "Ireland", "Belgium", "Netherlands", "Luxembourg", "Denmark", "Poland", "Czechia", "Slovakia", "Hungary", "Austria", "Switzerland", "Italy", "Slovenia", "Croatia", "Bosnia and Herz.", "Serbia", "Montenegro", "Kosovo", "Macedonia", "Albania", "Bulgaria", "Romania", "Moldova", "Belarus", "Lithuania", "Latvia", "Georgia", "China", "North Korea", "South Korea", "Japan", "New Zealand", "Uganda", "Rwanda", "Burundi", "Nigeria", "Ghana", "Togo", "Benin", "Guinea", "Guinea-Bissau", "Sierra Leone", "Côte d'Ivoire", "Bangladesh", "Cuba", "Haiti", "Dominican Rep.", "Jamaica", "Puerto Rico", "Bahamas", "Trinidad and Tobago", "Guatemala", "El Salvador", "Honduras"],
  forest: ["Canada", "Russia", "Norway", "Sweden", "Finland", "Estonia"],
  lush: ["Thailand", "Vietnam", "Laos", "Cambodia", "Myanmar", "Sri Lanka", "Philippines", "Taiwan", "Nicaragua", "Costa Rica", "Panama", "Belize", "Liberia", "Cameroon", "Central African Rep.", "Fiji", "Vanuatu", "New Caledonia", "Solomon Is.", "Timor-Leste", "Ecuador"],
  jungle: ["Brazil", "Colombia", "Venezuela", "Guyana", "Suriname", "Dem. Rep. Congo", "Congo", "Gabon", "Eq. Guinea", "Indonesia", "Malaysia", "Brunei", "Papua New Guinea"],
  tundra: ["Iceland", "Fr. S. Antarctic Lands"],
  ice: ["Greenland", "Antarctica"],
};

const BY_COUNTRY: Record<string, Terrain> = Object.fromEntries(
  (Object.entries(COUNTRY_TERRAIN) as [Terrain, string[]][]).flatMap(([t, list]) => list.map((c) => [c, t])),
);

/** A country's land, from the list or, failing that, its latitude. */
export function countryTerrain(name: string, lat: number): Terrain {
  if (BY_COUNTRY[name]) return BY_COUNTRY[name];
  const a = Math.abs(lat);
  return a > 65 ? "tundra" : a > 50 ? "forest" : a > 35 ? "farmland" : a > 15 ? "prairie" : "lush";
}
