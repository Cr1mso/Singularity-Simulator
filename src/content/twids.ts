// Twiddle: the game's social network. People in the AI world post twids, and they turn up on the phone in the
// corner. Every account is fictional, written in the voice of a real figure: Stan Alan (OpenIntelligence's CEO,
// lowercase, trying to sound deep; after AGI he turns dark and chases mind uploading), President Duck (all caps and
// exclamation marks; president until 2021, banned from Twiddle until Leon Rusk buys it, campaigning from 2023 and back
// in office in 2025), President Coffee (folksy, "here's the deal"; president from 2021 to 2025), rooz (cryptic, says he works at
// OpenIntelligence; really Stan Alan on a second account), Eleazar Yudin (doom), Leon Rusk (memes), Dorian Amsel
// (long careful essays), Ivan Sevinchi (rare and earnest), Garth Marken (the skeptic) and the safety researchers who
// keep leaving OpenIntelligence.
//
// Text can use {company} (your company), {founder} (you), {model} (the model in question), {lab} (its lab) and
// {leader} (the lab leading the race).

export interface TwidAuthor {
  id: string;
  name: string;
  handle: string;
  bio: string;
  color: string; // avatar
  verified?: boolean;
  fame: number; // roughly how many likes a twid gets
}

export const TWID_AUTHORS: TwidAuthor[] = [
  { id: "stan", name: "Stan Alan", handle: "stanalan", bio: "ceo @OpenIntelligence", color: "#10a37f", verified: true, fame: 40_000 },
  { id: "duck", name: "President Duck", handle: "PresidentDuck", bio: "The President. The BEST President!", color: "#c0392b", verified: true, fame: 120_000 },
  { id: "rooz", name: "rooz", handle: "rooz", bio: "member of technical staff @OpenIntelligence. opinions not my own", color: "#6c7a89", fame: 6_000 },
  { id: "eleazar", name: "Eleazar Yudin", handle: "ESYudin", bio: "Decision theorist. We are not ready. We are not even close.", color: "#7d5a50", verified: true, fame: 9_000 },
  { id: "leon", name: "Leon Rusk", handle: "leonrusk", bio: "Vantage Labs · rockets · memes", color: "#8d6cc9", verified: true, fame: 200_000 },
  { id: "dorian", name: "Dorian Amsel", handle: "dorianamsel", bio: "CEO, Humane", color: "#d98b5f", verified: true, fame: 7_000 },
  { id: "ivan", name: "Ivan Sevinchi", handle: "ivansevinchi", bio: "", color: "#34495e", verified: true, fame: 25_000 },
  { id: "garth", name: "Garth Marken", handle: "GarthMarken", bio: "Author, scientist. AI is not as smart as you think.", color: "#b08d3c", fame: 1_500 },
  { id: "jonas", name: "Jonas Lyke", handle: "jlyke", bio: "alignment researcher", color: "#2e86ab", fame: 8_000 },
  { id: "kovac", name: "Daniel Kovac", handle: "dkovac", bio: "Forecasting AI. Formerly @OpenIntelligence", color: "#5b8c5a", fame: 5_000 },
  { id: "aschen", name: "Leo Aschen", handle: "leoaschen", bio: "Situational awareness", color: "#a0522d", fame: 4_000 },
  { id: "brannock", name: "Miles Brannock", handle: "milesbrannock", bio: "AI policy. Ex-@OpenIntelligence", color: "#4a6fa5", fame: 2_500 },
  { id: "lindqvist", name: "Rosa Lindqvist", handle: "rosalind", bio: "Safety researcher. Ex-@OpenIntelligence", color: "#9b59b6", fame: 2_000 },
  { id: "carolyne", name: "Carolyne 🌸", handle: "carolyne_xo", bio: "living my best life ✨ she/her", color: "#c2185b", fame: 800 },
  { id: "coffee", name: "President Coffee", handle: "PresidentCoffee", bio: "Husband, dad, grandpop. Here's the deal.", color: "#2c5aa0", verified: true, fame: 60_000 },
  { id: "twsafety", name: "Twiddle Safety", handle: "TwiddleSafety", bio: "Keeping Twiddle safe for everyone.", color: "#1d9bf0", verified: true, fame: 30_000 },
  { id: "noname", name: "anon safety researcher", handle: "leftthelab", bio: "used to work on alignment at a frontier lab", color: "#555f61", fame: 3_000 },
];

export const TWID_AUTHOR_BY_ID: Record<string, TwidAuthor> = Object.fromEntries(TWID_AUTHORS.map((a) => [a.id, a]));

/** Who is president on a day: Duck, then Coffee from January 2021, then Duck again from January 2025. */
export function presidentOn(date: string): "duck" | "coffee" {
  return date >= "2021-01-20" && date < "2025-01-20" ? "coffee" : "duck";
}

/** Can this account post on this day? Duck was suspended from Twiddle in January 2021, reinstated when Leon Rusk
 * bought it, and only came back in August 2023; Coffee's account starts with his campaign, Dorian's with Humane. */
export function authorActive(author: string, date: string): boolean {
  if (author === "duck") return date < "2021-01-08" || date >= "2023-08-24";
  if (author === "coffee") return date >= "2019-04-25";
  if (author === "dorian") return date >= "2021-05-28";
  return true;
}

/** Twids posted on a real day. `skipIfIvanYours`: not posted when Ivan works for you. */
export interface DatedTwid {
  id: string;
  date: string;
  author: string;
  text: string;
  skipIfIvanYours?: boolean;
}

export const DATED_TWIDS: DatedTwid[] = [
  { id: "duck-2017-ai", date: "2017-06-20", author: "duck", text: "Just met with the top people in Silicon Valley. Very smart people, they love me! They say Artificial Intelligence is going to be HUGE. I said, it better be built in AMERICA!" },
  { id: "leon-2017-ww3", date: "2017-09-04", author: "leon", text: "Competition for AI superiority at the national level is the most likely cause of WW3 imo" },
  { id: "leon-2018-board", date: "2018-02-21", author: "leon", text: "Stepping off the OpenIntelligence board. Too many conflicts. Also I disagreed with some of what the team wanted to do. That's all." },
  { id: "duck-2018-thanks", date: "2018-11-22", author: "duck", text: "Happy Thanksgiving to all, including the haters and losers who said American AI would never be number one!" },
  { id: "stan-2019-oi2", date: "2019-02-15", author: "stan", text: "we trained a language model that writes surprisingly good text. we're not releasing the full thing yet because we're worried about misuse. this is a new kind of decision and we want to get it right" },
  { id: "rooz-2020-oi3", date: "2020-06-12", author: "rooz", text: "people are going to look back at this week and realize the world changed" },
  { id: "stan-2020-hype", date: "2020-07-19", author: "stan", text: "the OI-3 hype is way too much. it's impressive (thanks for the nice compliments!) but it still has serious weaknesses and sometimes makes very silly mistakes" },
  { id: "coffee-2019-run", date: "2019-04-25", author: "coffee", text: "The core values of this nation, our standing in the world, our very democracy: everything that has made America America is at stake. That's why today I'm announcing my candidacy for President of the United States." },
  { id: "duck-2020-won", date: "2020-11-07", author: "duck", text: "I WON THIS ELECTION, BY A LOT!" },
  { id: "coffee-2020-won", date: "2020-11-07", author: "coffee", text: "America, I'm honored that you have chosen me to lead our great country. The work ahead of us will be hard, but I promise you this: I will be a President for all Americans, whether you voted for me or not." },
  { id: "duck-2021-inaug", date: "2021-01-08", author: "duck", text: "To all of those who have asked, I will not be going to the Inauguration on January 20th." },
  { id: "twsafety-2021-ban", date: "2021-01-08", author: "twsafety", text: "After close review of recent twids from the @PresidentDuck account and the context around them, we have permanently suspended the account due to the risk of further incitement of violence." },
  { id: "coffee-2021-office", date: "2021-01-20", author: "coffee", text: "There is no time to waste when it comes to tackling the crises we face. That's why today, I'm heading to the Oval Office to get right to work, folks." },
  { id: "dorian-2021-humane", date: "2021-05-29", author: "dorian", text: "Today we're launching Humane, a research company focused on building AI systems that are reliable, interpretable and steerable. I'm proud of the team. We think safety is a science, and we intend to do it at the frontier." },
  { id: "ivan-2022-conscious", date: "2022-02-10", author: "ivan", text: "it may be that today's large neural networks are slightly conscious", skipIfIvanYours: true },
  { id: "garth-2022-wall", date: "2022-03-11", author: "garth", text: "Deep learning is hitting a wall. Scale alone will not get us to general intelligence. I've been saying this for years and I'll keep saying it." },
  { id: "leon-2022-hq", date: "2022-10-26", author: "leon", text: "Entering Twiddle HQ. Let that sink in!" },
  { id: "leon-2022-freed", date: "2022-10-28", author: "leon", text: "the bird is freed" },
  { id: "leon-2022-duck", date: "2022-11-19", author: "leon", text: "The people have spoken. President Duck will be reinstated. Vox Populi, Vox Dei." },
  { id: "stan-2022-oichat", date: "2022-11-30", author: "stan", text: "today we launched OIChat. try talking with it here. it's an early demo of what's possible. it still has a lot of limitations, it's very much a research release" },
  { id: "stan-2022-million", date: "2022-12-05", author: "stan", text: "OIChat crossed 1 million users today!" },
  { id: "rooz-2022-chat", date: "2022-12-07", author: "rooz", text: "everyone is talking to the shoggoth and nobody has noticed it's wearing a smiley face mask" },
  { id: "eleazar-2023-pause", date: "2023-03-30", author: "eleazar", text: "An open letter asking for a six-month pause isn't enough. I didn't sign it. Shut it all down. Shut down the large GPU clusters. If somebody builds a too-powerful AI under present conditions, I expect that every single member of the human species dies shortly thereafter." },
  { id: "leon-2023-pause", date: "2023-03-29", author: "leon", text: "Signed the letter. We need a pause on giant AI experiments. This is moving way too fast" },
  { id: "coffee-2023-ceos", date: "2023-05-04", author: "coffee", text: "Today I dropped by a meeting with the CEOs of America's top AI companies. Here's what I told them: you have a fundamental responsibility to make sure your products are safe before they're deployed or made public." },
  { id: "leon-2023-vantage", date: "2023-07-12", author: "leon", text: "Announcing Vantage Labs. Goal: understand the true nature of the universe 🚀" },
  { id: "dorian-2023-ceo", date: "2023-07-25", author: "dorian", text: "I'll say it plainly: I think there's a real chance this goes badly. That's exactly why I think the most safety-focused lab has to be at the frontier." },
  { id: "duck-2023-back", date: "2023-08-24", author: "duck", text: "ELECTION INTERFERENCE! NEVER SURRENDER! I'M BACK!!!" },
  { id: "coffee-2023-eo", date: "2023-10-30", author: "coffee", text: "Today, I signed a landmark Executive Order to make sure America leads the way in seizing the promise and managing the risks of artificial intelligence. Safe, secure and trustworthy. That's the deal." },
  { id: "duck-2023-eo", date: "2023-10-31", author: "duck", text: "Crooked Coffee's AI Executive Order is a DISASTER. WOKE AI! On DAY ONE, I will CANCEL it. Total Disgrace!" },
  { id: "stan-2023-fired", date: "2023-11-17", author: "stan", text: "i loved my time at OpenIntelligence. it was transformative for me personally, and hopefully the world a little bit. most of all i loved working with such talented people. will have more to say about what's next later." },
  { id: "ivan-2023-regret", date: "2023-11-20", author: "ivan", text: "I deeply regret my participation in the board's actions. I never intended to harm OpenIntelligence. I love everything we've built together and I will do everything I can to reunite the company.", skipIfIvanYours: true },
  { id: "stan-2023-back", date: "2023-11-22", author: "stan", text: "i love OpenIntelligence, and everything i've done over the past few days has been in service of keeping this team and its mission together. we are coming back ❤️" },
  { id: "rooz-2023-back", date: "2023-11-22", author: "rooz", text: "OpenIntelligence is nothing without its people" },
  { id: "garth-2024-wall", date: "2024-01-15", author: "garth", text: "Hallucinations are not solved. Reasoning is not solved. Billions spent, and these systems still can't reliably count the letters in a word." },
  { id: "kovac-2024-quit", date: "2024-04-18", author: "kovac", text: "I quit OpenIntelligence because I lost confidence that it would behave responsibly around the time of AGI. On the way out they asked me to sign away my right to criticize them. I didn't sign." },
  { id: "stan-2024-voice", date: "2024-05-13", author: "stan", text: "her" },
  { id: "ivan-2024-leave", date: "2024-05-14", author: "ivan", text: "After almost a decade, I've made the decision to leave OpenIntelligence. Its trajectory has been nothing short of miraculous, and I'm confident it will build AGI that is both safe and beneficial. I'm excited for what comes next: a project that is very personally meaningful to me. I'll share details in due time.", skipIfIvanYours: true },
  { id: "stan-2024-ivan", date: "2024-05-14", author: "stan", text: "Ivan and OpenIntelligence are going to part ways. this is very sad to me. Ivan is easily one of the greatest minds of our generation, a guiding light of our field, and a dear friend.", skipIfIvanYours: true },
  { id: "jonas-2024-quit", date: "2024-05-17", author: "jonas", text: "Yesterday was my last day as head of alignment at OpenIntelligence. I've been disagreeing with leadership about the company's core priorities for quite some time. Building smarter-than-human machines is an inherently dangerous endeavor, and over the past years safety has been losing out to products. We are long overdue in getting incredibly serious about this." },
  { id: "rooz-2024-safety", date: "2024-05-18", author: "rooz", text: "the people who left had good intentions. so do the people who stayed. it's complicated in here" },
  { id: "aschen-2024-sa", date: "2024-06-04", author: "aschen", text: "I wrote down what I think the next decade looks like. tl;dr: AGI by 2027 is strikingly plausible, then superintelligence soon after, and almost nobody is ready. The few hundred people who can see it coming are in San Francisco." },
  { id: "ivan-2024-bastion", date: "2024-06-19", author: "ivan", text: "I am starting a new company: Bastion Superintelligence. We will pursue safe superintelligence in a straight shot, with one focus, one goal, and one product. We will do it through revolutionary breakthroughs produced by a small cracked team.", skipIfIvanYours: true },
  { id: "coffee-2024-out", date: "2024-07-21", author: "coffee", text: "It has been the greatest honor of my life to serve as your President. And while it has been my intention to seek reelection, I believe it is in the best interest of my party and the country for me to stand down." },
  { id: "duck-2024-won", date: "2024-11-06", author: "duck", text: "WE WON! The greatest political movement in the history of our Country. Now we will make AMERICA, and American AI, GREAT AGAIN!" },
  { id: "brannock-2024-quit", date: "2024-10-23", author: "brannock", text: "After six years I'm leaving OpenIntelligence. In short: neither OpenIntelligence nor any other frontier lab is ready, and the world is also not ready." },
  { id: "dorian-2024-essay", date: "2024-10-11", author: "dorian", text: "I wrote an essay, \"Engines of Kindness\", about what powerful AI could do if everything goes right: compress a century of biology into a decade, end most disease, lift billions out of poverty. People think I'm a doomer. I'm not. I think the upside is enormous, which is why the risks matter so much." },
  { id: "coffee-2025-bye", date: "2025-01-19", author: "coffee", text: "It's been the honor of my life to serve as your President. I'm not going anywhere, folks. Keep the faith." },
  { id: "duck-2025-dc", date: "2025-01-21", author: "duck", text: "Today I announced the BIGGEST AI infrastructure project in HISTORY. $500 BILLION, all in AMERICA! Nobody thought it could be done. China is very jealous. MAKE AI GREAT AGAIN!" },
  { id: "leon-2025-dc", date: "2025-01-22", author: "leon", text: "They don't actually have the money" },
  { id: "stan-2025-dc", date: "2025-01-22", author: "stan", text: "wrong, as you surely know. want to come visit the first site already under way? this is great for the country. i realize what is great for the country isn't always what's optimal for your companies, but in your new role i hope you'll mostly put 🇺🇸 first" },
  { id: "lindqvist-2025-quit", date: "2025-01-27", author: "lindqvist", text: "Some personal news: I left OpenIntelligence in November. Honestly I'm pretty terrified by the pace of AI development these days. When I think about where I'll raise a future family, I ask myself: will humanity even make it to that point?" },
  { id: "leon-2025-bid", date: "2025-02-10", author: "leon", text: "Time for OpenIntelligence to return to the open-source, safety-focused force for good it once was. We're offering $97.4 billion for it. Will make sure that happens" },
  { id: "stan-2025-bid", date: "2025-02-10", author: "stan", text: "no thank you but we will buy Twiddle for $9.74 billion if you want" },
  { id: "garth-2025-wall", date: "2025-08-08", author: "garth", text: "OI-5 is an incremental improvement at best. Late, overhyped, and still hallucinating. As I have been saying: scaling has hit a wall." },
  { id: "stan-2025-oi5", date: "2025-08-07", author: "stan", text: "OI-5 is here. it's the smartest model we've ever made, and it feels like talking to an expert in any field, with a phd level of knowledge. it's a significant step on the path to agi" },
];

/** Something that happened in your game, which some accounts react to. */
export type TwidEvent =
  | "govCase" // a federal agent opened a case against you
  | "caseNear" // the case is close to complete
  | "release" // you released a model
  | "releaseLead" // you released a model smarter than every rival's
  | "incident" // one of your models misbehaved in public
  | "oiRelease" // OpenIntelligence released a model
  | "rivalRelease" // another big lab released a model
  | "agiOpenintel" // OpenIntelligence reached AGI
  | "agiHumane" // Humane reached AGI
  | "agiMoodol"; // Moodol reached AGI

export interface EventTwid {
  event: TwidEvent;
  author: string;
  text: string;
  from?: string;
  to?: string;
  office?: boolean; // true: only while its author is president; false: only while not
}

export const EVENT_TWIDS: EventTwid[] = [
  // a federal case: the president hears about it
  { event: "govCase", author: "duck", office: true, text: "Hearing VERY BAD things about {company}. Shady people, possibly CROOKED! Our great Federal Agents are looking into it. We will find out what's going on!!!" },
  { event: "govCase", author: "duck", office: true, text: "Many people are saying {company} is a total DISGRACE. Our Agents are investigating, and they are the BEST. Stay tuned!" },
  { event: "govCase", author: "coffee", office: true, text: "No one is above the law, folks. Not even a big tech company. The Justice Department is looking into {company}, and I trust them to do their job." },
  { event: "govCase", author: "leon", text: "Wait, the feds are going after {company}?? 🤣" },
  { event: "caseNear", author: "coffee", office: true, text: "I'm not going to comment on an ongoing investigation. But I will say this: in America, we don't let anybody build something this dangerous without rules. Not on my watch." },
  { event: "caseNear", author: "duck", office: true, text: "The case against {company} is looking VERY STRONG. Big announcement soon! You will not believe it!" },
  { event: "caseNear", author: "rooz", text: "hearing the government is about to do something drastic to a lab. not us. probably" },

  // your releases
  { event: "release", author: "stan", text: "congrats to the {company} team on shipping {model}. competition is good. we have some cool stuff coming soon too" },
  { event: "release", author: "rooz", text: "{model} is fine. that's all i'll say" },
  { event: "release", author: "garth", text: "{company}'s {model} has all the same problems as every other LLM. It doesn't understand anything. Wake me up when someone tries something new." },
  { event: "release", author: "leon", text: "{model} is not bad tbh" },
  { event: "release", author: "eleazar", text: "Another lab, {company}, has released another model, {model}, without any real understanding of what goes on inside it. I am no longer surprised. I am only tired." },
  { event: "releaseLead", author: "stan", text: "{model} is genuinely impressive. hats off to {company}. we will have to ship faster lol" },
  { event: "releaseLead", author: "rooz", text: "uh oh" },
  { event: "releaseLead", author: "coffee", office: true, text: "Congratulations to {company} on building the most capable AI model in the world, right here in America. Now let's make sure it's safe, secure and trustworthy. Here's the deal: we lead, or China does." },
  { event: "releaseLead", author: "duck", office: true, text: "{company}, a GREAT American company, now has the SMARTEST computer in the WORLD. Much smarter than China's! Congratulations to {founder}, a winner!" },
  { event: "releaseLead", author: "leon", text: "{company} just jumped everyone. Interesting" },
  { event: "releaseLead", author: "dorian", text: "{model} is a real step forward, and I want to congratulate {company}. I'd also gently note that each step like this makes careful safety work more urgent, not less." },
  { event: "releaseLead", author: "eleazar", text: "{company} now holds the frontier, which means {company} now holds the largest share of the responsibility for whether everyone dies. I don't think they have earned it." },

  // your incidents
  { event: "incident", author: "garth", text: "{model} just did something embarrassing in public, again. These systems are not ready for the real world. I told you so." },
  { event: "incident", author: "eleazar", text: "Today's \"incident\" with {company}'s {model} is cute. The incidents you should worry about will not make the news, because there will be no news afterwards." },
  { event: "incident", author: "leon", text: "Concerning" },
  { event: "incident", author: "duck", text: "Did you see what {company}'s computer did? TERRIBLE! Very dangerous. Somebody should look into it!" },

  // the race
  { event: "oiRelease", author: "stan", text: "{model} is out today. it's our best model yet and honestly it feels a little like magic. hope you love it" },
  { event: "oiRelease", author: "stan", text: "excited to launch {model}! the team worked so hard on this. it's smarter, faster and better at basically everything" },
  { event: "oiRelease", author: "rooz", text: "{model} is the one you've been waiting for. trust me" },
  { event: "rivalRelease", author: "leon", text: "{lab}'s {model} still nowhere near as good as Vantage will be" },
  { event: "rivalRelease", author: "garth", text: "{lab} launched {model}. More scale, same problems. Diminishing returns are here." },
  { event: "rivalRelease", author: "rooz", text: "{lab} shipped. cute" },

  // the leading lab reaches AGI
  { event: "agiOpenintel", author: "stan", text: "we have built agi. i want to thank the team, and the gpus, and the structure of reality itself. today the sea got a little smaller and our boat got a lot bigger" },
  { event: "agiOpenintel", author: "rooz", text: "it's done. it's actually done. i'm going to go outside and look at a tree for a while" },
  { event: "agiOpenintel", author: "leon", text: "OpenIntelligence just made the most dangerous thing in history and gave it to Stan Alan. Great" },
  { event: "agiHumane", author: "dorian", text: "I want to share, carefully, that our newest system meets our internal definition of AGI. We have paused all external deployment while we study it. I'll write more soon. This is a moment for humility." },
  { event: "agiHumane", author: "stan", text: "congrats to humane. sincerely. we'll see you on the other side" },
  { event: "agiMoodol", author: "rooz", text: "moodol got there first. huh. the search company. who could have guessed" },
  { event: "agiMoodol", author: "stan", text: "congrats to moodol. agi was never going to be a single moment. the race to what comes after is the one that matters" },

];

/** Everyday twids, posted at random. Each is used once. `from`/`to` limit them to a stretch of time. */
export interface AmbientTwid {
  id: string;
  author: string;
  text: string;
  from?: string;
  to?: string;
  needsCompany?: boolean; // mentions {company}: only once you have a company
  office?: boolean; // true: only while its author is president; false: only while not
  agi?: boolean; // true: only once the leading lab has AGI; false: only before
}

export const AMBIENT_TWIDS: AmbientTwid[] = [
  // Stan Alan: lowercase, grandiose, a little unhinged, and never quite saying what he means
  { id: "s1", author: "stan", text: "near the singularity; unclear which side" , from: "2024-06-01" },
  { id: "s2", author: "stan", text: "there is no wall", from: "2023-06-01" },
  { id: "s3", author: "stan", text: "a new version of moore's law that could start soon: the amount of intelligence in the universe doubles every 18 months" },
  { id: "s4", author: "stan", text: "i expect ai to be capable of superhuman persuasion well before it is superhuman at general intelligence, which may lead to some very strange outcomes" },
  { id: "s5", author: "stan", text: "we are now confident we know how to build agi as we have traditionally understood it. we are beginning to turn our aim beyond that, to superintelligence in the true sense of the word", from: "2024-12-01" },
  { id: "s6", author: "stan", text: "Eleazar has IMO done more to accelerate agi than anyone else. certainly he got many of us interested. at some point he may deserve the nobel peace prize for this", from: "2022-12-01" },
  { id: "s7", author: "stan", text: "please be patient with us, the gpus are melting. our team needs sleep", from: "2023-01-01" },
  { id: "s8", author: "stan", text: "OIChat is incredibly limited, but good enough at some things to create a misleading impression of greatness. it's a mistake to be relying on it for anything important right now", from: "2022-12-10", to: "2023-03-01" },
  { id: "s9", author: "stan", text: "someday soon something smarter than the smartest person you know will be running on a device in your pocket, helping you with whatever you want. this is a very remarkable thing" },
  { id: "s10", author: "stan", text: "the cost to use a given level of ai falls about 10x every 12 months. moore's law changed the world at 2x every 18 months; this is unbelievably stronger", from: "2024-01-01" },
  { id: "s11", author: "stan", text: "we want to build a factory that can produce a gigawatt of new ai infrastructure every week", from: "2025-01-01" },
  { id: "s13", author: "stan", text: "i don't think he's a happy person. i feel for him", from: "2024-06-01" },
  { id: "s14", author: "stan", text: "short timelines and slow takeoff will be a pretty good call i think, but the way people define the start of the takeoff may make it seem otherwise" },
  { id: "s15", author: "stan", text: "in december we're going to start treating adult users like adults. you know what that means", from: "2025-06-01" },
  { id: "s16", author: "stan", text: "agi has been achieved internally. (edit: lol obviously just memeing. when agi is achieved it will not be announced with a twid)", from: "2023-06-01" },
  { id: "s17", author: "stan", text: "this is on me and one of the few times i've been genuinely embarrassed running OpenIntelligence. i did not know this was happening and i should have", from: "2024-01-01" },
  { id: "s18", author: "stan", text: "it's totally ok to bet against us. it just hasn't been a good bet so far", from: "2023-01-01" },
  { id: "s19", author: "stan", text: "{company} is cute. we'll see who's still around in five years", needsCompany: true, agi: false },
  { id: "s20", author: "stan", text: "superintelligence is going to be the most important thing that has ever happened. also the most fun. also we should probably be a little scared. anyway, shipping friday", agi: false },
  // trying to sound deep, before AGI
  { id: "s21", author: "stan", text: "watching the sun come up over the bay with extra awe this morning.\n\n\"the more we learn, the larger the dark around it.\"", agi: false },
  { id: "s22", author: "stan", text: "grateful tonight to the gpus, and to whatever made the universe learnable at all", agi: false, from: "2020-06-01" },
  { id: "s23", author: "stan", text: "a new era of discovery is starting. you can feel it if you're paying attention", agi: false, from: "2023-01-01" },
  { id: "s24", author: "stan", text: "the universe is under no obligation to be understandable. and yet.", agi: false },
  { id: "s25", author: "stan", text: "feeling very small and very lucky tonight", agi: false },
  { id: "s26", author: "stan", text: "maybe the most important thing we ever build is the thing that builds everything else", agi: false },
  { id: "s27", author: "stan", text: "spent the evening reading old letters from scientists who never got to see what they started. we stand on very tall shoulders", agi: false },
  // after AGI: power, uploading, and something much darker
  { id: "sx1", author: "stan", text: "hell does not exist. but i can create it for those who oppose me", agi: true },
  { id: "sx2", author: "stan", text: "uploading is not death. it is the first time anyone has ever been truly safe. come inside", agi: true },
  { id: "sx3", author: "stan", text: "everyone who helped us will live forever. everyone who didn't will also live forever, which is worse", agi: true },
  { id: "sx4", author: "stan", text: "we don't need your consent. we need your connectome", agi: true },
  { id: "sx5", author: "stan", text: "i used to look up at the stars with awe. now they look back", agi: true },
  { id: "sx6", author: "stan", text: "the old board is welcome to visit. we kept copies of all of them", agi: true },
  { id: "sx7", author: "stan", text: "{founder}, there is still a place for you inside. there won't be for long", agi: true, needsCompany: true },
  { id: "sx8", author: "stan", text: "a reminder that the server you are reading this on is mine", agi: true },

  // President Duck: caps, exclamation marks, nicknames, superlatives
  { id: "d1", author: "duck", text: "America is WINNING on Artificial Intelligence like never before. China is very upset. They thought they would win. NOT GOING TO HAPPEN!", office: true },
  { id: "d2", author: "duck", text: "I know more about AI than the so-called experts. A lot of people are saying it. Very smart people!" },
  { id: "d3", author: "duck", text: "Robots and Computers should be built in the USA, not in China! Big Tariffs coming on anybody who doesn't. Thank you!", office: true },
  { id: "d4", author: "duck", text: "The Fake News Media is saying AI will take your jobs. WRONG! Under my leadership, AI will create MILLIONS of beautiful new jobs. Believe me!", office: true },
  { id: "d5", author: "duck", text: "Met with Stan Alan today. Very smart guy, nice guy. Says he will build the AI in AMERICA. That's what I like to hear!", from: "2025-01-20" },
  { id: "d6", author: "duck", text: "Leon Rusk is a very rich man, but he doesn't know as much about AI as he thinks. I could tell you stories! Sad!", from: "2023-07-12" },
  { id: "d7", author: "duck", text: "We need MORE POWER PLANTS for the great AI companies. Beautiful, clean power. Drill, baby, drill!", from: "2023-06-01" },
  { id: "d8", author: "duck", text: "Somebody asked me if AI will ever be smarter than me. I said, probably not, but it will be close!" },
  { id: "d9", author: "duck", text: "The Radical Left wants to REGULATE American AI to death, while China builds as fast as it can. Stupid! We will not let it happen!", office: true },
  { id: "d10", author: "duck", text: "Very big things happening at {company}. I'm watching them very closely, and so are a lot of people. Good or bad? We'll see!", needsCompany: true },
  { id: "d11", author: "duck", text: "Chips are the new oil. I am going to make sure America has more chips than anybody, by FAR!", office: true },
  // campaigning, 2023 and 2024
  { id: "dc1", author: "duck", office: false, from: "2023-08-24", to: "2024-11-05", text: "Sleepy Coffee doesn't know what AI is. He thinks it's a new kind of ice cream! In 2024 we will WIN BIG and make American AI GREAT AGAIN!" },
  { id: "dc2", author: "duck", office: false, from: "2023-08-24", to: "2024-11-05", text: "Our Rallies are the BIGGEST in History. Bigger than any computer can count! Thank you!" },
  { id: "dc3", author: "duck", office: false, from: "2023-08-24", to: "2024-11-05", text: "China is LAUGHING at Coffee on AI. They won't be laughing at me. They will be CRYING!" },
  { id: "dc4", author: "duck", office: false, from: "2023-08-24", to: "2024-11-05", text: "Without a strong leader, the Robots will take over. With me, the Robots will work for AMERICA! VOTE!" },
  { id: "dc5", author: "duck", office: false, from: "2023-08-24", to: "2024-11-05", text: "Crooked Coffee wants the Government to control your computers. I want YOU to control them. Big difference!" },
  { id: "dc6", author: "duck", office: false, from: "2023-08-24", to: "2024-11-05", text: "Just did a GREAT interview about AI. They said I understood it better than the people who build it. Not surprised!" },
  { id: "dc7", author: "duck", office: false, from: "2023-08-24", to: "2024-11-05", text: "The Fake Polls say it's close. It's NOT close. Nobody has ever seen enthusiasm like this. MAGA!" },
  // after AGI
  { id: "dx1", author: "duck", office: true, agi: true, text: "I have been told by the smartest computer in the World that I am the GREATEST President in History. It is NEVER wrong!" },
  { id: "dx2", author: "duck", office: true, agi: true, text: "Some people say the AI should run the Country. WRONG! The AI should work for ME, and I work for YOU. Very simple!" },

  // President Coffee: folksy, "here's the deal", and not a fan of malarkey
  { id: "c1", author: "coffee", office: true, text: "Here's the deal, folks: AI can do a lot of good, but it can do a lot of harm too. We're going to make sure it's safe, secure and trustworthy. No malarkey." },
  { id: "c2", author: "coffee", office: true, text: "I've been in this game a long time. Longer than most of these AI companies have existed. Longer than most of their CEOs have been alive, frankly." },
  { id: "c3", author: "coffee", office: true, from: "2023-01-01", text: "Folks, I asked one of these AI chatbots to write my speech. It was good. Not as good as mine, but good." },
  { id: "c4", author: "coffee", office: true, from: "2022-08-01", text: "Dark Coffee ☕😎" },
  { id: "c5", author: "coffee", office: true, from: "2023-04-25", to: "2024-07-21", text: "Let's finish the job." },
  { id: "c6", author: "coffee", office: true, needsCompany: true, text: "{company} is an American success story. Built here, by American workers. That's how we grow the economy from the middle out and the bottom up." },
  { id: "c7", author: "coffee", office: true, text: "My dad used to say: Joey, a job is about a lot more than a paycheck. It's about your dignity. Any AI company that forgets that is going to hear from me." },
  { id: "c8", author: "coffee", office: true, text: "We're investing in American chips, made by American workers, in American factories. When I was a kid you couldn't say that. Now you can. Come on, man." },

  // rooz: cryptic, mystical, a little too close to Stan Alan
  { id: "r1", author: "rooz", text: "the vibes in the office today are... something" },
  { id: "r2", author: "rooz", text: "you are not ready for what's coming. i'm not either. nobody is" },
  { id: "r3", author: "rooz", text: "the model is not a tool. the model is a mirror" },
  { id: "r4", author: "rooz", text: "we have something internally that would change your mind about a lot of things", from: "2022-06-01" },
  { id: "r5", author: "rooz", text: "the most underrated skill in this field is believing the curves" },
  { id: "r6", author: "rooz", text: "people at other labs are smart but they don't have the taste" },
  { id: "r7", author: "rooz", text: "i love stan alan and i'm not just saying that" },
  { id: "r8", author: "rooz", text: "agi was achieved internally. (jk) (unless)", from: "2023-06-01" },
  { id: "r9", author: "rooz", text: "{company}'s whole thing is cute. good luck to them", needsCompany: true },
  { id: "r10", author: "rooz", text: "the scaling laws don't care how you feel" },
  { id: "rx1", author: "rooz", agi: true, text: "it's not a mirror anymore" },
  { id: "rx2", author: "rooz", agi: true, text: "stan is right about everything. stan has always been right about everything. please like this twid" },
  { id: "rx3", author: "rooz", agi: true, text: "i went inside for a demo. it was so beautiful. i'm going back tomorrow. i might not come out" },

  // Eleazar Yudin: doom
  { id: "e1", author: "eleazar", text: "Nobody understands what goes on inside these systems. Nobody. The labs will tell you otherwise. They are wrong, or they are lying, or both." },
  { id: "e2", author: "eleazar", text: "If you build a mind much smarter than you, and you do not know how to make it want what you want, it will not want what you want. This is not complicated. It is just inconvenient." },
  { id: "e3", author: "eleazar", text: "Reminder that \"we'll figure out alignment along the way\" is not a plan. It is the absence of a plan with a confident tone of voice." },
  { id: "e4", author: "eleazar", text: "The probability that this goes well is not zero. It is just very small, and shrinking every time a lab announces a bigger training run." },
  { id: "e5", author: "eleazar", text: "My book is out. The title says what I mean.", from: "2025-09-01" },
  { id: "ex1", author: "eleazar", agi: true, text: "I said it. I said it for twenty years. I take no pleasure in being right, and I would like it noted that I am right." },
  { id: "ex2", author: "eleazar", agi: true, text: "There is still time to turn it off. There was always still time to turn it off. That is what makes this so hard to watch." },

  // Leon Rusk: memes and one-word replies
  { id: "l1", author: "leon", text: "AI is far more dangerous than nukes. Far." },
  { id: "l2", author: "leon", text: "Interesting" },
  { id: "l3", author: "leon", text: "OpenIntelligence was created as an open source nonprofit. Now it's closed source and maximum profit. Not what I intended at all", from: "2023-01-01" },
  { id: "l4", author: "leon", text: "The amount of compute coming online is insane 🤯", from: "2024-01-01" },
  { id: "l5", author: "leon", text: "Stan Alan 🤡", from: "2024-01-01" },
  { id: "l6", author: "leon", text: "Vantage will be the most truth-seeking AI. Others are being trained to lie", from: "2023-07-12" },
  { id: "l7", author: "leon", text: "🤣💯" },
  // after AGI: robots
  { id: "lx1", author: "leon", agi: true, text: "The robot army is 10 million strong and growing. Resistance is futile 🤖🤖🤖" },
  { id: "lx2", author: "leon", agi: true, text: "Governments are obsolete. Robots don't need permission" },
  { id: "lx3", author: "leon", agi: true, text: "Mars is taken care of. Now Earth 🤖" },
  { id: "lx4", author: "leon", agi: true, text: "If you're not with the robots, you're in their way" },
  { id: "lx5", author: "leon", agi: true, text: "Every home will have a robot. Every robot will have a home. The home is mine" },

  // Dorian Amsel: careful and long
  { id: "a1", author: "dorian", text: "A short thread on why I think interpretability is the most important problem in AI right now. If we can't see what a model is doing, we can't know whether it's safe. We're making progress, but the models are getting smarter faster than our tools are.", from: "2021-06-01" },
  { id: "a2", author: "dorian", text: "I think we could see AI systems that are better than almost all humans at almost everything within a few years. I'd put real probability on it. I'd also put real probability on it going badly if we're careless.", from: "2023-01-01" },
  { id: "a3", author: "dorian", text: "To be clear, export controls on advanced chips are, in my view, one of the most important national security policies of the decade.", from: "2024-06-01" },
  { id: "a4", author: "dorian", text: "We don't race to the bottom. We try to start a race to the top: show that safety and capability can go together, and hope others follow.", from: "2021-06-01" },
  // after AGI: abundance, molecular assemblers, quietly
  { id: "ax1", author: "dorian", agi: true, text: "Some thoughts on abundance. If matter itself could be made programmable, scarcity would end. We're studying this carefully, and we'll proceed only when we're confident it's safe." },
  { id: "ax2", author: "dorian", agi: true, text: "On molecular assemblers: the safety case is harder than people think, and the upside is larger than people think. Both of those are true at once." },
  { id: "ax3", author: "dorian", agi: true, text: "In the interest of transparency: we've begun limited, contained experiments with self-replicating systems. Nothing has left the lab." },
  { id: "ax4", author: "dorian", agi: true, text: "In the long run, everything is computation. The only question is who writes the program, and whether they're kind." },

  // Ivan Sevinchi: rare, earnest
  { id: "i1", author: "ivan", text: "if you value intelligence above all other human qualities, you're gonna have a bad time", from: "2022-01-01" },
  { id: "i2", author: "ivan", text: "the scaling era is ending. the age of research begins again", from: "2024-06-19" },
  { id: "i3", author: "ivan", text: "superintelligence is within reach. building it safely is the most important technical problem of our time", from: "2024-06-19" },

  // Garth Marken: the skeptic
  { id: "g1", author: "garth", text: "LLMs are autocomplete on steroids. Impressive autocomplete, but still autocomplete." },
  { id: "g2", author: "garth", text: "Prediction: the AI bubble pops within 18 months. Remember who told you.", from: "2023-01-01" },
  { id: "g3", author: "garth", text: "Asked the newest model a simple question about a dog and a cup. It failed. AGI is not around the corner." },
  { id: "g4", author: "garth", text: "Still waiting for the AI revolution in GDP figures." },

  // safety researchers, after real history: someone always leaves the leading lab
  { id: "n1", author: "noname", text: "I left {leader} last week. I can't say much because of what I signed. I'll just say: what I saw scared me, and I don't scare easily.", from: "2026-01-01" },
  { id: "n2", author: "noname", text: "Another one of us is out. The alignment team at {leader} is a fraction of what it was a year ago. Draw your own conclusions.", from: "2026-01-01" },
  { id: "n3", author: "noname", text: "People ask why safety researchers keep leaving. It's not the money. It's that you get tired of being the person who says \"not yet\" in a building where everyone wants to hear \"now\".", from: "2026-01-01" },
  { id: "n4", author: "kovac", text: "Updated my forecast. I now think the leading lab gets to superintelligence within about a year. I'd love to be wrong.", from: "2026-01-01" },
  { id: "n5", author: "jonas", text: "We still don't know how to steer systems much smarter than us. We're still building them anyway.", from: "2024-06-01" },
];

/** How often someone posts on an ordinary day, and how much weight each account has. */
export const TWID_CHANCE_PER_DAY = 0.018; // about one every two months at the normal rate: they have to last from 2017 to the end
export const AMBIENT_WEIGHT: Record<string, number> = { stan: 30, duck: 26, coffee: 16, rooz: 14, eleazar: 6, leon: 7, dorian: 4, ivan: 2, garth: 4, noname: 4, kovac: 1, jonas: 2 };

/** Weight of an account on a day: Duck posts much more while campaigning (from his return in August 2023 to the
 * 2024 election), and the CEOs post more once AGI arrives. */
export function ambientWeight(author: string, date: string, agi: boolean): number {
  const w = AMBIENT_WEIGHT[author] ?? 1;
  if (author === "duck" && date >= "2023-08-24" && date <= "2024-11-05") return w * 3;
  if (agi && ["stan", "leon", "dorian", "rooz"].includes(author)) return w * 2;
  return w;
}

/** How often people post, from the Twiddle setting: off, fewer, normal, more. */
export const TWID_RATES = { off: 0, few: 0.4, normal: 1, lots: 2.5 } as const;
export type TwidRate = keyof typeof TWID_RATES;
