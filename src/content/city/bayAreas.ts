// The Bay Area overview: one entry per county ("area"). Text here is map flavour, not game rules.
// status 'open' areas have a playable city section (cityId); 'later' areas are not built yet.
export interface BayArea { id: string; name: string; nickname: string; status: "open" | "later"; cityId?: string; fill: string; blurb: string }
export const bayAreas: BayArea[] = [
 {id:'san-francisco',name:'San Francisco',nickname:'The City',status:'open',cityId:'sf',fill:'#ead7ab',
  blurb:'Downtown towers, South of Market warehouses, Victorian streets and the Embarcadero waterfront.'},
 {id:'santa-clara',name:'Santa Clara',nickname:'Silicon Valley',status:'open',cityId:'santa-clara',fill:'#ecd59f',
  blurb:'Garages, office parks, chip makers and a famous university, spread along El Camino Real.'},
 {id:'san-mateo',name:'San Mateo',nickname:'The Peninsula',status:'later',fill:'#dcdcaa',
  blurb:'Quiet towns between the city and the valley. Venture offices line the road over the hills.'},
 {id:'alameda',name:'Alameda',nickname:'The East Bay',status:'later',fill:'#e4d5a6',
  blurb:'Oakland’s port and Berkeley’s university, across the Bay Bridge from the city.'},
 {id:'contra-costa',name:'Contra Costa',nickname:'Over the hills',status:'later',fill:'#ddd4a4',
  blurb:'Suburbs, refineries and ridgelines behind the East Bay hills.'},
 {id:'marin',name:'Marin',nickname:'North of the Gate',status:'later',fill:'#cfdcaa',
  blurb:'Headlands, redwoods and small towns at the far end of the Golden Gate Bridge.'},
 {id:'sonoma',name:'Sonoma',nickname:'Wine country',status:'later',fill:'#d4daa8',
  blurb:'Vineyards, farms and weekend houses north of the bay.'},
 {id:'napa',name:'Napa',nickname:'Wine country',status:'later',fill:'#dad5a2',
  blurb:'A valley of vineyards and very expensive dinners.'},
 {id:'solano',name:'Solano',nickname:'The North Bay',status:'later',fill:'#e6dbab',
  blurb:'Farmland, a naval town and the road to Sacramento.'},
 {id:'santa-cruz',name:'Santa Cruz',nickname:'Over the hill',status:'later',fill:'#cad9a5',
  blurb:'Mountains, redwoods and a surf town on the other side of the valley.'}
];
