// San Francisco city section: a dense, alternate South of Market / Financial District by the bay.
// Grid: 8 blocks east–west (u) by 8 north–south (v), 14 tiles apart. The bay is to the east (+u).
// zones: one letter per block (row = v, column = u). Landmarks are placed first; the rest is packed.
// Names marked provisional in docs/GAME_AND_STORY.md stay provisional here.
import { describe } from "./names";
import { B, L, type CitySpec, type ZoneStyle } from "./types";
const zones=[
 'TTTDDSSW',
 'TTDUDSLW',
 'CCSDLLLW',
 'CCLLPLLW',
 'RRSLLLLW',
 'RRRPRSLW',
 'RRRRRRSW',
 'RRRRSLLW'
];
const zoneStyles: Record<string, ZoneStyle> = {
 T:{district:'downtown',offices:true,depthShare:.5,pool:[B('skyliner',.8),B('archtower',1.1),B('terraces',1.1),B('artdeco',1.6)]},
 D:{district:'downtown',offices:true,depthShare:.5,pool:[B('artdeco',1.6),B('terraces',.4),B('archtower',.4),B('brownstone',1.2),B('corner_store',1.2),B('clinic',.35),B('cinema',.25),B('diner',.4),B('warehouse',.35)]},
 S:{district:'downtown',depthShare:.5,streetTrees:5,pool:[B('corner_store',3),B('diner',1),B('brownstone',1.6),B('saloon',.5),B('barrel_tavern',.3),B('coffee_pot',.25),B('donut_shop',.25),B('cinema',.35),B('artdeco',.6),B('dome_restaurant',.1)]},
 U:{district:'downtown',park:true,parkName:'Commonwealth Square',trees:8},
 C:{district:'civic',depthShare:.5,plaza:true,streetTrees:3,pool:[B('corner_store',1),B('diner',.4),B('brownstone',.8)]},
 L:{district:'labs',ground:'ground_concrete',depthShare:.5,access:'Front entrance and loading door',pool:[B('warehouse',4),B('brownstone',1),B('corner_store',1),B('diner',.5),B('clinic',.4),B('saloon',.3),B('rowhouse',.6),B('artdeco',.3)]},
 P:{district:'residential',park:true,parkName:'Pocket park',trees:16},
 R:{district:'residential',ground:'ground_grass',depthShare:.5,gap:.08,streetTrees:3,pool:[B('victorian',3),B('shotgun',2),B('brownstone',2),B('rowhouse',1.3),B('cape_cod',.8),B('corner_store',.7),B('church',.15)]},
 W:{district:'waterfront',depthShare:.55,order:['e','s','n','w'],pool:[B('warehouse',4),B('diner',.6),B('motel',.5,['e','w']),B('gas_station',.3),B('corner_store',.5)]}
};
const landmarks=[
 // Market District / Financial towers.
 L([1,0],0,5,'skyliner','meridian-tower','Meridian Tower','OFFICES','The bay looks small from the boardroom. Most problems do.',{important:true}),
 L([2,0],5,5,'archtower','exchange-tower','Pacific Exchange','OFFICES','Investors, accountants, and very expensive conference rooms.'),
 L([0,1],0,5,'artdeco','veil-capital','Veil Capital','INVESTMENT OFFICE','An investment office where introductions matter as much as ideas.',{important:true}),
 L([0,0],5,5,'terraces','bay-terraces','Bay Terraces','OFFICES','Young companies share an address and disagree about almost everything else.'),
 L([3,0],0,5,'artdeco','press-building','The Meridian Ledger','NEWSPAPER','The business pages follow money, influence, and occasionally the truth.'),
 L([5,0],4,5,'cinema','bay-cinema','Bay Picture House','CINEMA','Science fiction on the screen; enthusiastic arguments on the sidewalk.'),
 L([6,0],0,7,'coffee_pot','coffee-stack','Coffee Stack','CAFE','A landmark coffee pot with a perfectly ordinary menu.'),
 L([5,1],0,6,'donut_shop','loop-donuts','Infinite Loop Donuts','DONUT SHOP','A suspiciously effective way to keep a research team in the office.'),
 L([6,1],0,5,'saloon','cable-tavern','Cable Street Tavern','TAVERN','The oldest sign on a street full of new ideas.'),
 L([2,2],0,7,'diner','market-diner','Market Street Diner','DINER','Deals are discussed over refillable coffee. Most do not survive breakfast.'),
 // Civic Center.
 L([0,2],1,3,'sg_city_hall','city-hall','City Hall','CITY HALL','The civic center of an alternate San Francisco. Local decisions begin here.',{important:true}),
 L([1,2],0,4,'school','courthouse','Commonwealth Court','COURTHOUSE','The city’s court complex. Future disputes can reach beyond the laboratory.',{important:true}),
 L([0,3],0,3,'clinic','assembly-hall','State Assembly Annex','ASSEMBLY ANNEX','Regional government offices. Hearings and meetings belong here.',{important:true}),
 L([1,3],5,3,'police','city-police','City Police Station','POLICE STATION','Local policing and the daily business of a crowded city.'),
 L([1,3],0,5,'corner_store','public-archive','Municipal Archive','PUBLIC RECORDS','Old permits and public records, filed with more optimism than consistency.'),
 // Foundry Quarter: South of Market lofts. Lab names are placeholders, not settled factions.
 L([4,2],0,5,'sg_starter_lab','foundry-lab','Foundry Lab','YOUR STARTER LAB','A modest research space for a small team starting again after an earlier company sale.',{important:true,access:'Front entrance and service access'}),
 L([4,2],5,5,'brownstone','pacific-records','Pacific Records','RECORDS OFFICE','A quiet records-management business with a modest street entrance.'),
 L([5,2],0,5,'warehouse','compute-house','Compute House','COMPUTING SERVICES','A small commercial computing facility beside the workshops.'),
 L([5,3],0,5,'sg_openintel_lab','openmind-lab','OpenMind Lab','RIVAL LAB','Another young AI laboratory with ambitions much larger than its premises.',{important:true,access:'Front entrance and service access'}),
 L([3,3],0,5,'warehouse','workshop','Foundry Workshops','WORKSHOP','Repairs, fabrication, and a loading door for the next shipment.'),
 L([3,4],5,5,'sg_humane_lab','northstar-lab','Northstar Lab','RIVAL LAB','A small independent research lab with its own vision of what comes next.',{important:true,access:'Front entrance and service access'}),
 L([6,4],0,5,'warehouse','bay-survey','Bay Survey Services','SURVEY OFFICE','Surveying and technical services for the busy waterfront.'),
 L([6,2],0,5,'brownstone','foundry-offices','Foundry Offices','OFFICES','Several companies share a building and a very unreliable printer.'),
 // Embarcadero, facing the bay.
 L([7,0],5,0,'warehouse','ferry-hall','Bay Ferry Hall','FERRY TERMINAL','The city’s front door to the bay, with room for future arrivals and departures.',{important:true,facing:'e'}),
 L([7,1],5,0,'warehouse','pier-market','Pier Market','MARKET HALL','Produce, small traders, and the morning rhythm of the wharf.',{facing:'e'}),
 L([7,2],7,0,'motel','harbor-inn','Harbor Inn','HOTEL','Short stays, long stories, and a view of the piers.',{facing:'e'}),
 L([7,3],7,0,'diner','dock-diner','Dockside Diner','DINER','Early breakfasts for late shifts.',{facing:'e'}),
 L([7,4],6,0,'gas_station','port-services','Port Vehicle Services','SERVICE STATION','Fuel and maintenance for a city that keeps moving.',{facing:'e'}),
 L([7,5],5,0,'warehouse','reserve-post','Coastal Reserve Post','MILITARY RESERVE','A small military logistics presence near the working port.',{important:true,facing:'e'}),
 L([7,6],7,0,'radio_tower','signal-station','Harbor Signal Station','COMMUNICATIONS','A navigation and communications landmark above the port.',{facing:'e'}),
 // Neighborhoods.
 L([0,6],0,3,'hospital','general-hospital','San Francisco General','HOSPITAL','Emergency room, research wing and a parking problem.'),
 L([1,5],0,4,'church','mission-church','Mission Hill Church','CHURCH','Older than most of the street, and louder on Sundays.')
];
export const sanFrancisco: CitySpec = {
 id:'sf',name:'San Francisco',subtitle:'South of Market & the Embarcadero',seed:1906,pitch:14,road:2,
 zones,zoneStyles,landmarks,describe,
 districts:[
  {id:'downtown',name:'Market District',caption:'Commerce, capital & coffee',color:'#b0a47d'},
  {id:'civic',name:'Civic Center',caption:'Power in public view',color:'#c5ba96'},
  {id:'labs',name:'Foundry Quarter',caption:'Small teams. Large questions.',color:'#9aaeb2'},
  {id:'residential',name:'Mission Hill',caption:'Victorians, flats & corner stores',color:'#8caa7b'},
  {id:'waterfront',name:'Embarcadero',caption:'Warehouses, wharves & the bay',color:'#7fa7ad'}
 ],
 streets:{
  h:['Market Street','Mission Street','Howard Street','Folsom Street','Harrison Street','Bryant Street','Brannan Street','Townsend Street','King Street'],
  v:['Ninth Street','Eighth Street','Seventh Street','Sixth Street','Fifth Street','Fourth Street','Third Street','Second Street','The Embarcadero']
 },
 vehicles:22,vehicleKinds:['taxi','taxi','sedan','sedan','coupe','van','bus','truck'],pedestrianRoutes:16,
 waterfront:{side:'east',piers:[[1,7],[16,7],[30,9],[44,7],[58,8],[72,7],[86,9],[100,7]]},
 monuments:[{id:'civic-monument',u:3*14+5.5,v:14+5.5,height:52}],
 eventSites:[{id:'lab-service-arrival',buildingId:'foundry-lab'},{id:'port-arrival',buildingId:'reserve-post'}],
 // Authoring hooks only; never shown in the interface.
 hiddenRoles:{'pacific-records':'federal-investigations-front','bay-survey':'foreign-intelligence-front'}
};
