// Twiddle: the game's social network. People in the AI world post twids, and they turn up on the phone in the
// corner. Every account is fictional, written in the voice of a real figure: Stan Alan (OpenIntelligence's CEO,
// lowercase, grandiose and unhinged), President Duck (all caps and exclamation marks), rooz (cryptic, says he works at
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
  { id: "noname", name: "anon safety researcher", handle: "leftthelab", bio: "used to work on alignment at a frontier lab", color: "#555f61", fame: 3_000 },
];

export const TWID_AUTHOR_BY_ID: Record<string, TwidAuthor> = Object.fromEntries(TWID_AUTHORS.map((a) => [a.id, a]));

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
  { id: "stan-2019-oi2", date: "2019-02-15", author: "stan", text: "we trained a language model that writes surprisingly good text. we're not releasing the full thing yet because we're worried about misuse. this is a new kind of decision and we want to get it right" },
  { id: "rooz-2020-oi3", date: "2020-06-12", author: "rooz", text: "people are going to look back at this week and realize the world changed" },
  { id: "stan-2020-hype", date: "2020-07-19", author: "stan", text: "the OI-3 hype is way too much. it's impressive (thanks for the nice compliments!) but it still has serious weaknesses and sometimes makes very silly mistakes" },
  { id: "dorian-2021-humane", date: "2021-05-29", author: "dorian", text: "Today we're launching Humane, a research company focused on building AI systems that are reliable, interpretable and steerable. I'm proud of the team. We think safety is a science, and we intend to do it at the frontier." },
  { id: "ivan-2022-conscious", date: "2022-02-10", author: "ivan", text: "it may be that today's large neural networks are slightly conscious", skipIfIvanYours: true },
  { id: "garth-2022-wall", date: "2022-03-11", author: "garth", text: "Deep learning is hitting a wall. Scale alone will not get us to general intelligence. I've been saying this for years and I'll keep saying it." },
  { id: "stan-2022-oichat", date: "2022-11-30", author: "stan", text: "today we launched OIChat. try talking with it here. it's an early demo of what's possible. it still has a lot of limitations, it's very much a research release" },
  { id: "stan-2022-million", date: "2022-12-05", author: "stan", text: "OIChat crossed 1 million users today!" },
  { id: "rooz-2022-chat", date: "2022-12-07", author: "rooz", text: "everyone is talking to the shoggoth and nobody has noticed it's wearing a smiley face mask" },
  { id: "eleazar-2023-pause", date: "2023-03-30", author: "eleazar", text: "An open letter asking for a six-month pause isn't enough. I didn't sign it. Shut it all down. Shut down the large GPU clusters. If somebody builds a too-powerful AI under present conditions, I expect that every single member of the human species dies shortly thereafter." },
  { id: "leon-2023-pause", date: "2023-03-29", author: "leon", text: "Signed the letter. We need a pause on giant AI experiments. This is moving way too fast" },
  { id: "leon-2023-vantage", date: "2023-07-12", author: "leon", text: "Announcing Vantage Labs. Goal: understand the true nature of the universe 🚀" },
  { id: "dorian-2023-ceo", date: "2023-07-25", author: "dorian", text: "I'll say it plainly: I think there's a real chance this goes badly. That's exactly why I think the most safety-focused lab has to be at the frontier." },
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
  { id: "brannock-2024-quit", date: "2024-10-23", author: "brannock", text: "After six years I'm leaving OpenIntelligence. In short: neither OpenIntelligence nor any other frontier lab is ready, and the world is also not ready." },
  { id: "dorian-2024-essay", date: "2024-10-11", author: "dorian", text: "I wrote an essay, \"Engines of Kindness\", about what powerful AI could do if everything goes right: compress a century of biology into a decade, end most disease, lift billions out of poverty. People think I'm a doomer. I'm not. I think the upside is enormous, which is why the risks matter so much." },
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
  | "rivalRelease"; // another big lab released a model

export interface EventTwid {
  event: TwidEvent;
  author: string;
  text: string;
  from?: string;
  to?: string;
}

export const EVENT_TWIDS: EventTwid[] = [
  // a federal case: the president hears about it
  { event: "govCase", author: "duck", text: "Hearing VERY BAD things about {company}. Shady people, possibly CROOKED! Our great Federal Agents are looking into it. We will find out what's going on!!!" },
  { event: "govCase", author: "duck", text: "Many people are saying {company} is a total DISGRACE. Our Agents are investigating, and they are the BEST. Stay tuned!" },
  { event: "govCase", author: "leon", text: "Wait, the feds are going after {company}?? 🤣" },
  { event: "caseNear", author: "duck", text: "The case against {company} is looking VERY STRONG. Big announcement soon! You will not believe it!" },
  { event: "caseNear", author: "rooz", text: "hearing the government is about to do something drastic to a lab. not us. probably" },

  // your releases
  { event: "release", author: "stan", text: "congrats to the {company} team on shipping {model}. competition is good. we have some cool stuff coming soon too" },
  { event: "release", author: "rooz", text: "{model} is fine. that's all i'll say" },
  { event: "release", author: "garth", text: "{company}'s {model} has all the same problems as every other LLM. It doesn't understand anything. Wake me up when someone tries something new." },
  { event: "release", author: "leon", text: "{model} is not bad tbh" },
  { event: "release", author: "eleazar", text: "Another lab, {company}, has released another model, {model}, without any real understanding of what goes on inside it. I am no longer surprised. I am only tired." },
  { event: "releaseLead", author: "stan", text: "{model} is genuinely impressive. hats off to {company}. we will have to ship faster lol" },
  { event: "releaseLead", author: "rooz", text: "uh oh" },
  { event: "releaseLead", author: "duck", text: "{company}, a GREAT American company, now has the SMARTEST computer in the WORLD. Much smarter than China's! Congratulations to {founder}, a winner!" },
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

];

/** Everyday twids, posted at random. Each is used once. `from`/`to` limit them to a stretch of time. */
export interface AmbientTwid {
  id: string;
  author: string;
  text: string;
  from?: string;
  to?: string;
  needsCompany?: boolean; // mentions {company}: only once you have a company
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
  { id: "s19", author: "stan", text: "{company} is cute. we'll see who's still around in five years", needsCompany: true },
  { id: "s20", author: "stan", text: "superintelligence is going to be the most important thing that has ever happened. also the most fun. also we should probably be a little scared. anyway, shipping friday" },

  // President Duck: caps, exclamation marks, nicknames, superlatives
  { id: "d1", author: "duck", text: "America is WINNING on Artificial Intelligence like never before. China is very upset. They thought they would win. NOT GOING TO HAPPEN!" },
  { id: "d2", author: "duck", text: "I know more about AI than the so-called experts. A lot of people are saying it. Very smart people!" },
  { id: "d3", author: "duck", text: "Robots and Computers should be built in the USA, not in China! Big Tariffs coming on anybody who doesn't. Thank you!" },
  { id: "d4", author: "duck", text: "The Fake News Media is saying AI will take your jobs. WRONG! Under my leadership, AI will create MILLIONS of beautiful new jobs. Believe me!" },
  { id: "d5", author: "duck", text: "Met with Stan Alan today. Very smart guy, nice guy. Says he will build the AI in AMERICA. That's what I like to hear!", from: "2023-01-01" },
  { id: "d6", author: "duck", text: "Leon Rusk is a very rich man, but he doesn't know as much about AI as he thinks. I could tell you stories! Sad!", from: "2023-07-12" },
  { id: "d7", author: "duck", text: "We need MORE POWER PLANTS for the great AI companies. Beautiful, clean power. Drill, baby, drill!", from: "2023-06-01" },
  { id: "d8", author: "duck", text: "Somebody asked me if AI will ever be smarter than me. I said, probably not, but it will be close!" },
  { id: "d9", author: "duck", text: "The Radical Left wants to REGULATE American AI to death, while China builds as fast as it can. Stupid! We will not let it happen!" },
  { id: "d10", author: "duck", text: "Very big things happening at {company}. I'm watching them very closely, and so are a lot of people. Good or bad? We'll see!", needsCompany: true },
  { id: "d11", author: "duck", text: "Chips are the new oil. I am going to make sure America has more chips than anybody, by FAR!" },
  { id: "d12", author: "duck", text: "Happy Thanksgiving to all, including the haters and losers who said American AI would never be number one!" },

  // rooz: cryptic, mystical, a little too close to Stan Alan
  { id: "r1", author: "rooz", text: "the vibes in the office today are... something" },
  { id: "r2", author: "rooz", text: "you are not ready for what's coming. i'm not either. nobody is" },
  { id: "r3", author: "rooz", text: "the model is not a tool. the model is a mirror" },
  { id: "r4", author: "rooz", text: "we have something internally that would change your mind about a lot of things", from: "2022-06-01" },
  { id: "r5", author: "rooz", text: "the most underrated skill in this field is believing the curves" },
  { id: "r6", author: "rooz", text: "people at other labs are smart but they don't have the taste" },
  { id: "r7", author: "rooz", text: "i love stan allen and i'm not just saying that" },
  { id: "r8", author: "rooz", text: "agi was achieved internally. (jk) (unless)", from: "2023-06-01" },
  { id: "r9", author: "rooz", text: "{company}'s whole thing is cute. good luck to them", needsCompany: true },
  { id: "r10", author: "rooz", text: "the scaling laws don't care how you feel" },

  // Eleazar Yudin: doom
  { id: "e1", author: "eleazar", text: "Nobody understands what goes on inside these systems. Nobody. The labs will tell you otherwise. They are wrong, or they are lying, or both." },
  { id: "e2", author: "eleazar", text: "If you build a mind much smarter than you, and you do not know how to make it want what you want, it will not want what you want. This is not complicated. It is just inconvenient." },
  { id: "e3", author: "eleazar", text: "Reminder that \"we'll figure out alignment along the way\" is not a plan. It is the absence of a plan with a confident tone of voice." },
  { id: "e4", author: "eleazar", text: "The probability that this goes well is not zero. It is just very small, and shrinking every time a lab announces a bigger training run." },
  { id: "e5", author: "eleazar", text: "My book is out. The title says what I mean.", from: "2025-09-01" },

  // Leon Rusk: memes and one-word replies
  { id: "l1", author: "leon", text: "AI is far more dangerous than nukes. Far." },
  { id: "l2", author: "leon", text: "Interesting" },
  { id: "l3", author: "leon", text: "OpenIntelligence was created as an open source nonprofit. Now it's closed source and maximum profit. Not what I intended at all", from: "2023-01-01" },
  { id: "l4", author: "leon", text: "The amount of compute coming online is insane 🤯", from: "2024-01-01" },
  { id: "l5", author: "leon", text: "Stan Alan 🤡", from: "2024-01-01" },
  { id: "l6", author: "leon", text: "Vantage will be the most truth-seeking AI. Others are being trained to lie", from: "2023-07-12" },
  { id: "l7", author: "leon", text: "🤣💯" },

  // Dorian Amsel: careful and long
  { id: "a1", author: "dorian", text: "A short thread on why I think interpretability is the most important problem in AI right now. If we can't see what a model is doing, we can't know whether it's safe. We're making progress, but the models are getting smarter faster than our tools are.", from: "2021-06-01" },
  { id: "a2", author: "dorian", text: "I think we could see AI systems that are better than almost all humans at almost everything within a few years. I'd put real probability on it. I'd also put real probability on it going badly if we're careless.", from: "2023-01-01" },
  { id: "a3", author: "dorian", text: "To be clear, export controls on advanced chips are, in my view, one of the most important national security policies of the decade.", from: "2024-06-01" },
  { id: "a4", author: "dorian", text: "We don't race to the bottom. We try to start a race to the top: show that safety and capability can go together, and hope others follow.", from: "2021-06-01" },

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
export const TWID_CHANCE_PER_DAY = 0.03; // about one a month: the everyday twids have to last from 2017 to the end
export const AMBIENT_WEIGHT: Record<string, number> = { stan: 30, duck: 26, rooz: 14, eleazar: 6, leon: 7, dorian: 4, ivan: 2, garth: 4, noname: 4, kovac: 1, jonas: 2 };
