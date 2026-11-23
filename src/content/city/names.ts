// Everyday names and one-line descriptions for generated (non-landmark) buildings.
// They are scenery text only. Landmarks in each city file carry their own names.
import type { Described, ZoneStyle } from "./types";
const pick=<T,>(list:T[],r:()=>number):T=>list[Math.floor(r()*list.length)];
const SURNAMES=['Alvarez','Brennan','Castillo','Doyle','Fong','Garibaldi','Hollis','Ishida','Jensen','Kowalski','Lim','Moreno','Nakamura','Okafor','Petrakis','Quinn','Russo','Sato','Tran','Underwood','Vargas','Whitlock','Yee','Zamora','Abernathy','Delgado','Esposito','Holloway','Marchetti','Navarro'];
const WORDS=['Golden','Fog City','Bayside','Mission','Cable Car','Harbor','Twin Peaks','Pacific','Sunset','Lucky','Corner','Hilltop','Valley','Orchard','Redwood','Silver','Union','Coastal','Lighthouse','Sourdough'];
const SHOP=['Grocery','Hardware','Market','Liquors','Books','Radio & TV','Pharmacy','Florist','Laundromat','Deli','Records','Camera Shop','Bakery','Cleaners','Electronics'];
const FOOD:Record<string,string[]>={diner:['Diner','Grill','Lunch Counter','Breakfast Club','Café'],donut_shop:['Donuts'],coffee_pot:['Coffee'],barrel_tavern:['Tavern','Taproom'],saloon:['Saloon','Bar & Grill','Tavern'],dome_restaurant:['Rotunda'],burger_drive:['Burgers','Drive-In']};
const OFFICE=['Building','House','Tower','Center','Plaza','Exchange'];
const DESC:Record<string,string[]>={
 RESIDENCE:['A lived-in home with a crowded front step.','Neighbors share walls, parking and opinions.','Lights on late; somebody is working from the kitchen table.','A narrow house with a long history of tenants.'],
 FLATS:['Apartments above, a buzzer panel that half works below.','Several households, one staircase.','Flats with bay windows and thin floors.'],
 SHOP:['Everyday errands and the neighborhood noticeboard.','A small shop that knows its regulars by name.','Open early, closed whenever the owner decides.'],
 FOOD:['Coffee, gossip and the occasional business plan.','A regular stop for people who work nearby.','The booths fill up at lunch.'],
 OFFICES:['Offices for rent, floor by floor.','Lawyers, accountants and a few startups share the lobby.','Busy elevators, quiet corridors.'],
 WAREHOUSE:['Brick walls, big windows and cheap square footage.','A loading door, a freight elevator and a lot of potential.','Storage below, studios above.'],
 HOTEL:['Rooms by the night or by the week.'],SERVICE:['Fuel and repairs for a city that keeps moving.'],CHURCH:['A neighborhood congregation with a bake sale every month.'],
 CINEMA:['Double features and arguments on the sidewalk afterwards.'],CLINIC:['A walk-in clinic with a full waiting room.'],
 OFFICEPARK:['Low buildings, big parking lot, badge readers at every door.','A suburban office building with a rotating cast of tenants.'],
 MALL:['A strip of storefronts sharing one parking lot.'],SCHOOL:['A school that also hosts evening classes.']
};
export function describe(kind:string,{street,rand:r,zone}:{street:string;rand:()=>number;zone:ZoneStyle;id?:string}):Described{
 const d=(t:string)=>DESC[t][Math.floor(r()*DESC[t].length)];
 const short=street.replace(/ (Street|Avenue|Road|Boulevard|Way)$/,'');
 switch(kind){
  case 'victorian':case 'shotgun':case 'cape_cod':case 'bungalow':case 'ranch':case 'farmhouse':case 'trailer':
   return {name:pick(SURNAMES,r)+' House',kind:'RESIDENCE',description:d('RESIDENCE')};
  case 'brownstone':case 'rowhouse':
   return zone.offices?{name:short+' '+pick(['Chambers','Building','Offices'],r),kind:'OFFICES',description:d('OFFICES')}:{name:short+' '+pick(['Flats','Apartments','Walk-up'],r),kind:'FLATS',description:d('FLATS')};
  case 'corner_store':return {name:(r()<.5?pick(WORDS,r):pick(SURNAMES,r)+'’s')+' '+pick(SHOP,r),kind:'SHOP',description:d('SHOP')};
  case 'diner':case 'donut_shop':case 'coffee_pot':case 'barrel_tavern':case 'saloon':case 'dome_restaurant':case 'burger_drive':
   return {name:pick(WORDS,r)+' '+pick(FOOD[kind],r),kind:'EATERY',description:d('FOOD')};
  case 'artdeco':case 'archtower':case 'skyliner':case 'terraces':
   return {name:(r()<.5?pick(WORDS,r):short)+' '+pick(OFFICE,r),kind:'OFFICES',description:d('OFFICES')};
  case 'warehouse':return zone.campus?{name:pick(WORDS,r)+' '+pick(['Systems','Devices','Microworks','Data','Logic'],r),kind:'TECH COMPANY',description:d('OFFICEPARK')}:{name:short+' '+pick(['Warehouse','Lofts','Works','Studios','Depot'],r),kind:'WAREHOUSE',description:d('WAREHOUSE')};
  case 'clinic':case 'school':return zone.campus?{name:pick(WORDS,r)+' '+pick(['Office Park','Business Center','Tech Center'],r),kind:'OFFICES',description:d('OFFICEPARK')}:{name:short+' '+(kind==='clinic'?'Medical Offices':'Academy'),kind:kind==='clinic'?'CLINIC':'SCHOOL',description:d(kind==='clinic'?'CLINIC':'SCHOOL')};
  case 'motel':return {name:pick(WORDS,r)+' Motor Lodge',kind:'MOTEL',description:d('HOTEL')};
  case 'gas_station':return {name:short+' Service Station',kind:'SERVICE STATION',description:d('SERVICE')};
  case 'strip_mall':return {name:pick(WORDS,r)+' Plaza',kind:'SHOPPING',description:d('MALL')};
  case 'church':return {name:'St. '+pick(['Agnes','Brendan','Clare','Dominic','Francis','Joseph','Mary'],r)+'’s',kind:'CHURCH',description:d('CHURCH')};
  case 'cinema':return {name:pick(WORDS,r)+' Theatre',kind:'CINEMA',description:d('CINEMA')};
  default:return {name:short+' '+kind.replace(/_/g,' '),kind:kind.toUpperCase(),description:'Part of the everyday life of the city.'};
 }
}
