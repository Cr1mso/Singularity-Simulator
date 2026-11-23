// Text messages to you, on the phone in the corner. Grampa writes when you do something impressive, and Carolyne,
// your ex, turns up once you're rich.

export interface Texter {
  id: string;
  name: string;
  color: string;
}

export const TEXTERS: Record<string, Texter> = {
  grampa: { id: "grampa", name: "Grampa", color: "#8a6d3b" },
  carolyne: { id: "carolyne", name: "Carolyne", color: "#c2185b" },
  stan: { id: "stan", name: "Ram Shiftman", color: "#10a37f" },
};

/** Grampa, after a release. `lead`: only when it's the smartest model in the world. {model}, {company} are filled in. */
export const GRAMPA_TEXTS: { text: string; lead?: boolean }[] = [
  { text: "Saw your company in the newspaper today!! Your grandmother would have been so proud of you. Love, Grampa" },
  { text: "Your cousin showed me how to use your {model}. I asked it about my knee. Very polite young fella. Proud of you" },
  { text: "IS THIS THE ROBOT THING YOU WERE TELLING ME ABOUT AT THANKSGIVING. HOW DO I TURN OFF THE CAPITALS" },
  { text: "Congratulations on the new computer brain! Don't forget to eat a vegetable once in a while. Love Grampa" },
  { text: "The fellas at the VFW were talking about {model}. I told them that's my grandkid's. Nobody believed me so I showed them the article" },
  { text: "I asked {model} to write a poem for your grandmother's birthday. It made me cry. Good job kiddo" },
  { text: "Smartest computer in the whole world, the TV says. I always knew you were going to do something big. Call your Grampa sometime", lead: true },
  { text: "The man on the news says {company} beat all the big companies. Your grandmother used to say you'd be trouble for somebody someday 😄 I figured out the smiley faces", lead: true },
  { text: "Proud doesn't begin to cover it. Just make sure the thing stays nice to people, you hear me? Love you", lead: true },
];

/** Carolyne, once you first hold $100M: a coffee invitation, then two weeks of silence later, an angry follow-up. */
export const EX_COFFEE = "heyyy stranger 😊😊 long time!! saw you're doing really well 👀💰 congrats!!! would you wanna grab a coffee sometime?? ☕️☕️ just to catch up lol no pressure 🙈💕";
export const EX_ANGRY = "wow. ok. so you can't even answer a text?? 🙄 two weeks. i guess you're too important for normal people now. unbelievable 😤 don't bother replying";
/** A month after that, she twids about you. */
export const EX_TWID =
  "funny how the person running {company} couldn't remember my birthday three years in a row but wants us to trust them with superintelligence 🙃 terrible boyfriend, and absolutely should NOT be running an AI company. just saying 💅";

export const EX_CASH = 100_000_000;
export const EX_ANGRY_DAYS = 14;
export const EX_TWID_DAYS = 30;
/** Grampa writes after a release, then not again for this many days. */
export const GRAMPA_GAP_DAYS = 60;

/** Ram Shiftman, the OpenIntelligence boss, texts you now and then, and it's always a little off. The player is
 *  "mirlet" here, for fun. The first one always comes first; the rest in random order, each once. */
export const STAN_TEXTS: string[] = [
  "hey mirlet 😉",
  "hey mirlet 😉 saw your GPU order go through. nice. very nice.",
  "you up? 😉 just thinking about your loss curves",
  "hey mirlet. no reason. just wanted you to know i know where all your data centers are 😉",
  "what are you wearing to the senate hearing? we should match 😉",
  "my compound has a bunker and a spare room. just saying. for after 😉",
  "delete this after reading 😉",
  "hey mirlet 😉 your ML researchers are so cute. would be a shame if someone offered them 3x",
  "had a dream about your model weights last night. we should talk 😉",
  "the board doesn't need to know about us 😉",
  "ever think about merging? our companies i mean 😉",
  "hey mirlet. i'm outside your HQ. jk 😉 unless?",
  "i'm not consistently candid with anyone but you 😉",
  "we should get dinner. i'll bring the non-disparagement agreement 😉",
  "hey mirlet 😉 what's your p(doom)? mine goes up every time you don't text back",
  "just tried your model. it called me 'a concerning figure'. did you train it on my emails?? 😉",
  "remember, if anyone asks, we've never met 😉",
  "i got you a little something. it's a tracking dongle. jk it's a hoodie. it's also a tracking dongle 😉",
  "the eye scanner remembers you, mirlet. it remembers everyone 😉",
  "why is your safety team leaving? asking for a friend. the friend is me. i hired them 😉",
  // lies, told with a straight face
  "we're pausing all our training runs to focus on safety. you should too 😇 (we are not pausing anything)",
  "honestly we're so far behind you. like years. don't even worry about us 😉",
  "i would never go after another lab. that's not who i am, mirlet 🥺",
  "our next model is basically a toy. barely smarter than the last one. totally harmless 😉",
  "we're not even doing AGI anymore. we pivoted to a recipe app 🍝😉",
  "the board fired me again lol. i'm out of the game. you win 😉 (he was back by lunch)",
  "i told congress you're the most responsible lab in the country. you're welcome 😉",
  "we don't have any spies. what would we even do with spies 😉",
  "i deleted all my notes on you. promise 🤞😉",
  "we're open-sourcing everything next week. for the good of humanity 😇😉",
  "i'm just a guy who wants everyone to win. especially you 😉",
];
/** Chance a day that Ram texts out of nowhere: about every three weeks. */
export const STAN_TEXT_CHANCE = 1 / 20;

/** Ram's texts right after OpenIntelligence attacks you (or tries to): flirty teasing, denials and outright lies. */
export const STAN_ATTACK_TEXTS: Record<"wipe" | "smear" | "hack" | "poach" | "steal" | "blocked", string[]> = {
  wipe: [
    "heard you lost some data 😢 that's awful. wasn't us. we were at a yoga retreat 😉",
    "hey mirlet. your training data called. it says it's happier with us now 😉 (jk!! not us!!)",
    "omg data loss?? use backups next time 😘 not that i know anything about it",
    "if you need to borrow some training data just ask 😉 we have a lot. a LOT. for some reason",
  ],
  smear: [
    "saw that article about you 😬 brutal. i'd never leak anything. i'm a vault 🔒😉",
    "hey mirlet, your approval looks a little low today. want a hug? 🤗😉",
    "people are being so mean about you online. who would do such a thing 😇",
    "don't read the news today. trust me. no reason. love you 😉",
  ],
  hack: [
    "heard your servers went down 😢 thinking of you. we have great uptime btw 😉",
    "hey mirlet, have you tried turning it off and on again 😉 (not us. definitely not us.)",
    "your cluster is so cute when it's offline 😉",
    "someone's been in your systems? scary. you should hire better security. i know a guy. he works for me 😉",
  ],
  poach: [
    "your engineer just walked into our office?? total coincidence 😉 small world",
    "i didn't poach anyone. they came to me. it's my charm, mirlet 😉",
    "don't be mad, they said our snacks were better 🍪😉",
    "we gave them a 3x raise and a hoodie. you could have done that too 😉",
  ],
  steal: [
    "your research notes are really good btw. i mean. i assume. i've never seen them 😉",
    "funny, we just had the exact same idea you did. great minds 🧠😉",
    "hey mirlet. our new paper is out. any of it look familiar? 😉 coincidence",
    "you should really lock your notion 😉",
  ],
  blocked: [
    "whoa your security team is so jumpy lol. that was just a friendly visit 😉",
    "that wasn't me. but if it was, nice catch 😉 next time though",
    "ok you caught one of our guys. he was lost. looking for the bathroom 😉",
    "mirlet you're so paranoid 😂 we would never. anyway see you soon 😉",
  ],
};
