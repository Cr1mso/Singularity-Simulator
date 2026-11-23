// Santa Clara city section: an alternate Silicon Valley around El Camino Real.
// Bigger suburban blocks (16 tiles apart), houses with gaps and yards, office parks with parking.
import { describe } from "./names";
import { B, L, type CitySpec, type ZoneStyle } from "./types";
const zones=[
 'HHEOOFF',
 'HHEOGGF',
 'UUEOOFH',
 'UPECHHH',
 'HHEHHPH',
 'HHEHHHH'
];
const zoneStyles: Record<string, ZoneStyle> = {
 H:{district:'homes',ground:'ground_grass',depthShare:.5,gap:.55,yardTrees:.05,streetTrees:4,pool:[B('ranch',2),B('bungalow',2.2),B('cape_cod',1.6),B('farmhouse',.6),B('victorian',.3),B('trailer',.15)]},
 E:{district:'camino',depthShare:.55,gap:.25,parking:true,streetTrees:6,pool:[B('strip_mall',1.2),B('gas_station',.8),B('motel',.7),B('diner',.8),B('burger_drive',.6),B('donut_shop',.4),B('coffee_pot',.3),B('corner_store',1),B('barrel_tavern',.2),B('dome_restaurant',.15)]},
 O:{district:'offices',campus:true,depthShare:.5,gap:.4,parking:true,yardTrees:.04,streetTrees:4,pool:[B('clinic',1.2),B('school',.7),B('warehouse',1.3),B('strip_mall',.3)]},
 F:{district:'offices',campus:true,depthShare:.5,gap:.3,parking:true,pool:[B('warehouse',3),B('clinic',.5)]},
 G:{district:'offices',campus:true,ground:'ground_grass',depthShare:.5,gap:.5,parking:true,yardTrees:.06,pool:[B('clinic',1),B('warehouse',.6)]},
 U:{district:'campus',campus:true,ground:'ground_grass',depthShare:.5,gap:.6,yardTrees:.12,streetTrees:3,pool:[B('school',.6),B('church',.4),B('clinic',.5)]},
 C:{district:'homes',depthShare:.5,gap:.3,plaza:true,pool:[B('corner_store',1),B('diner',.4)]},
 P:{district:'homes',park:true,parkName:'Neighborhood park',trees:22}
};
const landmarks=[
 L([4,1],1,5,'sg_greencore_hq','greencore','GreenCore Campus','COMPUTING SUPPLIER','Graphics processors, workstations, and a waiting list. Two triangular glass buildings, and a line of trucks at the loading dock.',{important:true,access:'Visitor lobby and loading dock'}),
 L([0,2],3,5,'sg_mayfield_hall','mayfield-university','Mayfield University','UNIVERSITY','A famous campus whose graduates found companies before they finish degrees.',{important:true}),
 L([1,2],0,6,'school','mayfield-engineering','Mayfield Engineering Hall','UNIVERSITY BUILDING','Late-night labs, cold pizza and borrowed GPU time.'),
 L([0,0],1,7,'ranch','addison-garage','The Addison Avenue Garage','HISTORIC HOUSE','A family house with a famous garage. Several companies have started in rooms like it.',{important:true}),
 L([3,0],1,7,'sg_vantage_lab','valley-research-park','Valley Research Park','LAB SITE (UNASSIGNED)','An empty research building with fiber in the walls and a landlord who loves startups.',{important:true,access:'Front entrance and service access'}),
 L([4,0],1,5,'sg_moodol_campus','moodol-campus','Shoreline Campus','TECH CAMPUS','A sprawling campus of low buildings, bicycles and free lunches. Its owner shows up in this city as one of the big labs.',{important:true,access:'Visitor center and staff gates'}),
 L([3,2],1,7,'sg_bastion_lab','bastion-lab','Page Mill Annex','OFFICES','A plain office building with frosted windows and no sign on the door.',{access:'Badge door at the side'}),
 L([5,0],0,7,'warehouse','bayshore-semiconductor','Bayshore Semiconductor','CHIP PLANT','Clean rooms, bunny suits and a long line of trucks at the gate.'),
 L([6,1],0,7,'warehouse','valley-data-center','Valley Data Center','DATA CENTER','Racks of servers and a power bill nobody likes to talk about.'),
 L([3,3],0,5,'police','valley-police','Santa Clara Police','POLICE STATION','The local police department, mostly busy with traffic on El Camino.'),
 L([2,1],0,9,'diner','camino-diner','El Camino Diner','DINER','Founders sketch on napkins between pancakes.'),
 L([2,3],0,9,'motel','valley-motel','Valley Motor Lodge','MOTEL','Weekly rates for engineers who just moved here.',{facing:'s'})
];
export const santaClara: CitySpec = {
 id:'santa-clara',name:'Santa Clara',subtitle:'Silicon Valley along El Camino Real',seed:1939,pitch:16,road:2,
 zones,zoneStyles,landmarks,describe,crossing:'road_cross_nesw',
 districts:[
  {id:'offices',name:'Tech Parks',caption:'Chips, servers & badge readers',color:'#9aaeb2'},
  {id:'camino',name:'El Camino Real',caption:'Motels, diners & strip malls',color:'#c5ba96'},
  {id:'campus',name:'Mayfield',caption:'A university that starts companies',color:'#b0a47d'},
  {id:'homes',name:'Garden Homes',caption:'Ranch houses & two-car garages',color:'#8caa7b'}
 ],
 streets:{
  h:['Lawrence Expressway','Monroe Street','Benton Street','Homestead Road','Pruneridge Avenue','Stevens Creek Boulevard','Moorpark Avenue'],
  v:['Addison Avenue','Alma Street','Lincoln Street','El Camino Real','Scott Boulevard','Bowers Avenue','Mission College Boulevard','Great America Parkway']
 },
 vehicles:18,vehicleKinds:['sedan','sedan','coupe','pickup','van','truck','bus','taxi'],pedestrianRoutes:10,
 eventSites:[{id:'lab-service-arrival',buildingId:'valley-research-park'}],
 backdrop:'orchards'
};
