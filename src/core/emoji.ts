// Emoji to choose and reactions on what was written (gap 5), as plain values. The kit offers a set of much-used emoji,
// each with the words it is found by (`EMOJI_SET`, written below, nothing fetched); an app adds its own, each a name and
// a picture it gives. Found by every word typed, those whose words begin with them first; with nothing typed, the ones
// chosen lately first. Reactions are counted by emoji with who put each, and a press turns one's own on or off, drawn at
// once and put back where the app refuses it (`preact/emoji.tsx`).

/** An emoji to offer: the characters themselves, or an app's own, `:name:` with its picture. */
export interface EmojiItem {
  /** What is written: the characters, or `:name:` for an app's own. */
  emoji: string;
  /** What it is called, said to a screen reader and in its tip. */
  name: string;
  /** The words it is found by, the name's among them. */
  words: readonly string[];
  /** An app's own: its picture's address, as the app gives it. */
  picture?: string;
  /** An app's own: who added it, said at the grouped picker's foot while the keys are at it (gap 230). */
  by?: string;
  /** An app's own the reader may remove, as the app answers (moon glass holds no authority): Remove at the foot. */
  mayRemove?: boolean;
}

/** A reaction: an emoji, how many put it, who (as the app names them), and whether the reader is among them. */
export interface Reaction {
  emoji: string;
  count: number;
  who: readonly string[];
  mine: boolean;
}

/**
 * The much-used emoji, one to a line: the emoji, then its words, the first what it is called and typed by. The 322 of
 * Mythwright's classic client in its order (moonglass-203), so that a name written in one is found in the other; then the
 * twenty the kit offered that the classic has not.
 */
const WRITTEN = `
📄 page,document,file,paper
📘 blue book,book,manual,guide,handbook
📗 green book,book,notes
📕 red book,book,closed
📙 orange book,book
📚 books,library,study,learning,reading
📓 notebook,notes,journal
📒 ledger,notebook,accounts
📔 decorated notebook,journal,diary
📝 memo,note,writing,draft,pencil
✏️ pencil,write,edit
🖊️ pen,write,sign
📌 pushpin,pin,important
📎 paperclip,attachment
🔖 bookmark,saved,label
🏷️ label,tag
🗂️ dividers,index,folders,organise
📁 folder,files,directory
📂 open folder,files
🗃️ card box,archive,records
🗄️ cabinet,files,archive
📋 clipboard,checklist,tasks
✅ check,done,complete,yes
☑️ ballot check,done,tick
❌ cross,no,wrong,cancel
⚠️ warning,caution,alert
❗ exclamation,important,alert
❓ question,ask,help
💡 idea,light bulb,tip,insight
🔍 search,find,magnifier,look
🔎 search right,find,inspect
🔑 key,secret,access,password
🔒 lock,private,secure
🔓 unlocked,open,public
🛡️ shield,security,protect
⚙️ gear,settings,config,setup
🔧 wrench,tool,fix,maintenance
🔨 hammer,build,tool
🛠️ tools,build,repair
🧰 toolbox,tools,kit
🧪 test tube,test,experiment,lab
🔬 microscope,science,research
🧬 dna,biology,genetics
⚗️ alembic,chemistry
🧮 abacus,maths,count,calculate
📐 triangle ruler,geometry,maths,design
📏 ruler,measure,length
🧭 compass,direction,navigation
🗺️ map,world,plan,roadmap
📍 round pin,location,place
🚀 rocket,launch,ship,release,space
🛸 flying saucer,ufo,space
🛰️ satellite,space,orbit
✈️ airplane,travel,flight
🚗 car,drive,travel
🚲 bicycle,bike,ride
🚢 ship,boat,sail
⚓ anchor,port,harbour
🏁 chequered flag,finish,race,done
🚩 red flag,flag,issue,problem
🎯 target,goal,aim,bullseye
🏆 trophy,win,prize,award
🥇 first place,gold,medal,winner
🎖️ medal,military,honour
⭐ star,favourite,highlight
🌟 glowing star,shine,special
✨ sparkles,new,magic,shiny
🔥 fire,hot,urgent,burn
⚡ lightning,fast,power,energy,zap
💥 collision,boom,crash
💧 droplet,water,drop
🌊 wave,ocean,sea,water
🌈 rainbow,colour,pride
☀️ sun,sunny,day,weather
🌙 crescent moon,night,moon
☁️ cloud,weather,cloudy
⛅ sun behind cloud,weather
🌧️ rain,weather,rainy
❄️ snowflake,cold,winter,ice
🌍 globe europe africa,world,earth,global
🌎 globe americas,world,earth
🌏 globe asia,world,earth
🌐 globe meridians,web,internet,network
🪐 ringed planet,saturn,space
🌱 seedling,grow,new,start,plant
🌿 herb,leaf,plant
🍀 four leaf clover,luck
🌳 tree,deciduous,nature
🌲 evergreen,pine,tree
🌵 cactus,desert,plant
🌸 cherry blossom,flower,spring
🌻 sunflower,flower,summer
🌹 rose,flower,love
🍁 maple leaf,autumn,fall
🍄 mushroom,fungus
🐛 bug,insect,caterpillar,defect
🐞 lady beetle,bug,ladybird
🦋 butterfly,change,transform
🐝 bee,honeybee,busy,work
🐢 turtle,slow,tortoise
🐇 rabbit,fast,bunny
🦊 fox,clever
🐱 cat,kitten,pet
🐶 dog,puppy,pet
🦉 owl,wise,night
🐙 octopus,many arms
🦀 crab,rust
🐍 snake,python
🐳 whale,docker,big
🐘 elephant,memory,big,postgres
🦄 unicorn,rare,magic
🐉 dragon,myth,legend
🦕 dinosaur,old,legacy
🍎 red apple,fruit,apple
🍋 lemon,fruit,sour
🍕 pizza,food,slice
🍔 burger,food
🍰 cake,dessert,party
☕ coffee,hot drink,break,cafe
🍵 tea,green tea,cup
🍺 beer,drink,pub
🍷 wine,drink,glass
🎉 party popper,tada,celebrate,party,launch
🎊 confetti,celebrate
🎁 gift,present,birthday
🎈 balloon,party,birthday
🎂 birthday cake,birthday
🎄 christmas tree,holiday
🎃 jack o lantern,halloween
🎨 palette,art,design,colour,paint
🖌️ paintbrush,paint,art
🖼️ framed picture,picture,image,art
📷 camera,photo,picture
🎥 film camera,video,movie
🎬 clapper board,film,scene,action
🎭 performing arts,theatre,drama,masks
🎵 musical note,music,song
🎶 musical notes,music
🎧 headphones,audio,listen
🎤 microphone,talk,speak,podcast
🎮 video game,game,play,controller
🕹️ joystick,game,arcade
🎲 die,dice,random,game,chance
🧩 puzzle,piece,plugin,extension
♟️ chess pawn,strategy,chess
🃏 joker,card,wild
📺 television,tv,screen
📻 radio,broadcast
💻 laptop,computer,code,dev
🖥️ desktop computer,screen,monitor
⌨️ keyboard,type,input
🖱️ mouse,click,pointer
🖨️ printer,print
📱 phone,mobile,smartphone
☎️ telephone,phone,call
💾 floppy disk,save,disk
💿 optical disc,cd,disc
🧱 brick,building block,wall
🏗️ construction,build,crane,work in progress
🏠 house,home
🏡 house with garden,home
🏢 office building,office,company,work
🏭 factory,industry,production,build
🏛️ classical building,institution,government
🏰 castle,fortress
⛺ tent,camping
🗽 statue of liberty,freedom
🗻 mount fuji,mountain
⛰️ mountain,peak,climb
🏔️ snow capped mountain,mountain
🏝️ desert island,island,holiday
🛤️ railway track,track,path,roadmap
🛣️ motorway,road,highway
🚦 traffic light,status,signal
🚧 construction sign,work in progress,wip,blocked
🔔 bell,notification,alert
📣 megaphone,announce,announcement
📢 loudspeaker,announce,public
💬 speech balloon,chat,comment,talk,discussion
💭 thought balloon,think,idea
🗨️ left speech bubble,chat
🗣️ speaking head,speak,talk
✉️ envelope,mail,email,letter
📧 e-mail,email,mail
📨 incoming envelope,inbox,mail
📬 open mailbox,inbox,mail
📦 package,box,parcel,release,shipping
🗳️ ballot box,vote,poll
📅 calendar,date,schedule,day
📆 tear off calendar,date,plan
🗓️ spiral calendar,schedule,plan
⏰ alarm clock,time,alarm,reminder
⏱️ stopwatch,timer,time,speed
⌛ hourglass,time,waiting
⏳ hourglass flowing,time,pending
🕐 one o clock,time,clock
📈 chart increasing,growth,up,trend,stats
📉 chart decreasing,down,decline
📊 bar chart,stats,data,report,analytics
💹 chart yen,market,finance
💰 money bag,money,budget,finance
💵 dollar,money,cash
💶 euro,money,cash
💷 pound,money,cash
💳 credit card,payment,card,billing
🧾 receipt,invoice,bill
🏦 bank,finance,money
⚖️ balance scale,law,legal,justice,balance
📜 scroll,history,document,old
🔗 link,url,chain,connect
🧲 magnet,attract
🔋 battery,power,charge,energy
🔌 electric plug,plug,connect,power
💎 gem,diamond,valuable,precious
👑 crown,king,queen,lead
🎓 graduation cap,education,learning,school
🏫 school,education
👤 bust,person,user,profile
👥 busts,people,team,users,group
👋 waving hand,hello,welcome,hi
👍 thumbs up,+1,yes,ok,approve,like,agreed
👎 thumbs down,-1,no,dislike
👏 clapping,applause,well done
🙌 raising hands,celebrate,hooray
🙏 folded hands,pray,please,thanks
🤝 handshake,deal,agreement,partner
💪 flexed biceps,strong,strength
✋ raised hand,stop,wait
👀 eyes,look,watch,review
🧠 brain,think,mind,smart,knowledge
❤️ red heart,love,heart,favourite
🧡 orange heart,heart
💛 yellow heart,heart
💚 green heart,heart
💙 blue heart,heart
💜 purple heart,heart
🖤 black heart,heart
💔 broken heart,sad
😀 grinning face,happy,smile
😃 grinning face big eyes,happy
😄 grinning face smiling eyes,happy,joy
😁 beaming face,grin
😂 tears of joy,laugh,funny
🙂 slightly smiling face,smile
😉 winking face,wink
😊 smiling face,blush,happy
😍 heart eyes,love
🤔 thinking face,think,hmm,question
🤓 nerd face,geek,smart
😎 sunglasses,cool
🤯 exploding head,mind blown,wow
😴 sleeping face,sleep,tired
😢 crying face,sad,tear
😡 pouting face,angry,mad
😱 screaming face,fear,shock
🥳 partying face,party,celebrate
😆 laughing,grinning squinting,funny
🤣 rolling on the floor laughing,rofl,lol,funny
😅 grinning sweat,phew,relief,nervous
🙃 upside down face,silly,irony
😇 smiling halo,innocent,angel
🥰 smiling hearts,love,adore
😘 blowing a kiss,kiss,love
😮 open mouth,surprised,wow,oh
😕 confused face,confused,unsure
🙁 frowning face,sad,unhappy
😭 loudly crying,sob,sad
😬 grimacing,awkward,eek
🤗 hugging face,hug,thanks
🤷 shrug,dunno,whatever
🤦 facepalm,doh,oops
👌 ok hand,ok,perfect,fine
✌️ victory hand,peace,victory
🤞 crossed fingers,luck,hope
👆 pointing up,this,above
👉 pointing right,next,look
🙈 see no evil,oops,embarrassed
🤖 robot,bot,agent,automation,ai
👾 alien monster,game,space invader
👻 ghost,spooky
💀 skull,dead,danger
🧙 mage,wizard,magic
🦸 superhero,hero
🕵️ detective,investigate,spy
🧑‍💻 technologist,developer,coder,programmer
🧑‍🔬 scientist,research,lab
🧑‍🎨 artist,painter,design
🧑‍🏫 teacher,education,teach
🧑‍🚀 astronaut,space
🔴 red circle,red,stop
🟠 orange circle,orange
🟡 yellow circle,yellow
🟢 green circle,green,go,ok
🔵 blue circle,blue
🟣 purple circle,purple
⚫ black circle,black
⚪ white circle,white
🟥 red square,red
🟩 green square,green
🟦 blue square,blue
🔺 red triangle,up
🔷 blue diamond,diamond
♻️ recycling,recycle,reuse
🔄 arrows counterclockwise,refresh,sync,repeat
➡️ right arrow,next,forward
⬆️ up arrow,up
⬇️ down arrow,down
🔀 shuffle,random,mix
➕ plus,add
➖ minus,remove
♾️ infinity,forever,loop
💯 hundred points,perfect,score
🆕 new button,new
🆗 ok button,ok
🆘 sos,help,emergency
ℹ️ information,info,about
🔞 no one under eighteen,adult
🚫 prohibited,no,forbidden,blocked
⛔ no entry,stop,blocked
☢️ radioactive,danger
🏳️ white flag,surrender,flag
🏴 black flag,flag
🤨 raised eyebrow,doubt,sceptical
😐 neutral face,meh,blank
😶 face without mouth,silent,speechless
🙄 face with rolling eyes,eye roll
😏 smirking face,smirk
😯 hushed face,surprised
😲 astonished face,shocked,wow
😪 sleepy face,tired
😓 downcast face with sweat,stress
😤 face with steam,frustrated,triumph
😠 angry face,angry,mad
🤩 star struck,amazed,wow
🥲 smiling face with tear,grateful,touched
👈 pointing left,that,back
👇 pointing down,below,this
🛑 stop sign,stop,halt
🚨 police light,alert,urgent,incident
🔕 bell with slash,mute,quiet
🙉 hear no evil monkey
🙊 speak no evil monkey,secret
`;

export const EMOJI_SET: readonly EmojiItem[] = WRITTEN.trim()
  .split('\n')
  .map((line) => {
    const at = line.indexOf(' ');
    const words = line.slice(at + 1).split(',').map((one) => one.trim());
    return { emoji: line.slice(0, at), name: words[0]!.charAt(0).toUpperCase() + words[0]!.slice(1), words };
  });

/** An app's own emoji: written `:name:`, found by its name and any words given, drawn as its picture. */
export function ownEmoji(name: string, picture: string, words: readonly string[] = []): EmojiItem {
  return { emoji: `:${name}:`, name, words: [name, ...words], picture };
}

/**
 * The emoji of `items` found by what was typed, in the order they are offered: one called exactly that first, then those one
 * of whose words begins with every word typed, then those whose words hold each anywhere. With nothing typed, the ones in `recent` first (in
 * the order chosen), then the rest; an emoji typed itself is found alone.
 */
export function emojiFound(items: readonly EmojiItem[], typed: string, recent: readonly string[] = []): EmojiItem[] {
  const words = typed.toLowerCase().split(/[\s,:_]+/).filter(Boolean);
  if (!words.length) {
    const first = recent.map((one) => items.find((item) => item.emoji === one)).filter((one): one is EmojiItem => Boolean(one));
    return [...first, ...items.filter((item) => !recent.includes(item.emoji))];
  }
  const exact = items.find((item) => item.emoji === typed.trim());
  if (exact) return [exact];
  const called: EmojiItem[] = [];
  const begun: EmojiItem[] = [];
  const within: EmojiItem[] = [];
  const whole = words.join(' ');
  for (const item of items) {
    const by = item.words.flatMap((one) => one.toLowerCase().split(/[\s_-]+/));
    if (item.words[0]?.toLowerCase() === whole) called.push(item);
    else if (words.every((word) => by.some((one) => one.startsWith(word)))) begun.push(item);
    else if (words.every((word) => item.words.some((one) => one.toLowerCase().includes(word)))) within.push(item);
  }
  return [...called, ...begun, ...within];
}

/** The recent emoji after `emoji` is chosen: it first, each once, at most `most`. */
export function chosenRecent(recent: readonly string[], emoji: string, most = 24): string[] {
  return [emoji, ...recent.filter((one) => one !== emoji)].slice(0, most);
}

/** Where an arrow, Home or End goes in a grid of `count` laid `columns` to a row; it stays at either end. */
export function gridStep(at: number, key: 'left' | 'right' | 'up' | 'down' | 'home' | 'end', columns: number, count: number): number {
  if (count <= 0) return 0;
  const last = count - 1;
  const step = { left: -1, right: 1, up: -columns, down: columns, home: -Infinity, end: Infinity }[key];
  if (key === 'home') return 0;
  if (key === 'end') return last;
  const next = at + step;
  if (next < 0) return key === 'up' ? at : 0;
  if (next > last) return key === 'down' ? at : last;
  return next;
}

/**
 * Where an arrow, Home or End goes in a grid laid in groups (decision 0136, the app's own emoji under Custom, then the
 * rest under Emoji), `sizes` how many each group holds, `columns` to a row, each group beginning a row of its own: ↓ and ↑
 * go to the same column of the next or last row, across into the next or last group; ← and → along every one. Null for
 * ↑ from the first row, which leaves the grid.
 */
export function groupedStep(at: number, key: 'left' | 'right' | 'up' | 'down' | 'home' | 'end', columns: number, sizes: readonly number[]): number | null {
  const count = sizes.reduce((sum, one) => sum + one, 0);
  if (count <= 0) return 0;
  if (key === 'home') return 0;
  if (key === 'end') return count - 1;
  if (key === 'left') return Math.max(0, at - 1);
  if (key === 'right') return Math.min(count - 1, at + 1);
  const starts = sizes.map((_, i) => sizes.slice(0, i).reduce((sum, one) => sum + one, 0));
  const group = starts.findLastIndex((start, i) => sizes[i]! > 0 && at >= start);
  const here = at - starts[group]!;
  const column = here % columns;
  if (key === 'down') {
    if (here + columns < sizes[group]!) return at + columns;
    // The last row of a group that ends short: its last, as a row below it in the group would be.
    if (Math.floor(here / columns) < Math.floor((sizes[group]! - 1) / columns)) return starts[group]! + sizes[group]! - 1;
    const next = sizes.findIndex((size, i) => i > group && size > 0);
    return next < 0 ? at : starts[next]! + Math.min(column, sizes[next]! - 1);
  }
  if (here - columns >= 0) return at - columns;
  const last = sizes.findLastIndex((size, i) => i < group && size > 0);
  if (last < 0) return null;
  const row = Math.floor((sizes[last]! - 1) / columns) * columns;
  return starts[last]! + Math.min(row + column, sizes[last]! - 1);
}

/**
 * The reactions after the reader turns `emoji` on or off: a count up and the reader among who put it, or down and the
 * reader gone (a reaction no one has left taken away); turned on where none was, a new one at the end.
 */
export function toggled(reactions: readonly Reaction[], emoji: string, me: string): Reaction[] {
  const was = reactions.find((one) => one.emoji === emoji);
  if (!was) return [...reactions, { emoji, count: 1, who: [me], mine: true }];
  const next = was.mine ? { ...was, count: was.count - 1, who: was.who.filter((one) => one !== me), mine: false } : { ...was, count: was.count + 1, who: [...was.who, me], mine: true };
  return reactions.map((one) => (one === was ? next : one)).filter((one) => one.count > 0);
}

/**
 * Who put a reaction, as its tip says it: names, the first three of many then how many more, the reader (`me`) as You and
 * first, and the emoji itself (`shown`; an app's own as `:name:`).
 */
export function reactedSaid(reaction: Reaction, shown: string, me?: string): string {
  const all = me !== undefined && reaction.who.includes(me) ? ['You', ...reaction.who.filter((one) => one !== me)] : reaction.who;
  const who = all.length > 4 ? [...all.slice(0, 3), `${all.length - 3} more`] : [...all];
  const list = who.length < 2 ? who.join('') : `${who.slice(0, -1).join(', ')} and ${who.at(-1)}`;
  return `${list || `${reaction.count}`} reacted ${shown}`;
}

/**
 * An emoji's shortcode, as `:` and it are typed (gap 100): an app's own by its name, the kit's by its first words with
 * `_` for each space (`thumbs_up`).
 */
export const shortcodeOf = (item: EmojiItem): string => (item.picture ? item.name : item.words[0]!.trim().toLowerCase().replace(/\s+/g, '_'));

/** The shortcode being typed where the caret is: from its `:`, at a word's start, with two letters at least after it. */
export function colonTyping(text: string, caret: number): { from: number; typed: string } | null {
  const found = /(^|[\s(])(:([a-z0-9_+-]{2,}))$/i.exec(text.slice(0, caret));
  if (!found) return null;
  return { from: caret - found[2]!.length, typed: found[3]!.toLowerCase() };
}

/** The emoji of `items` a shortcode being typed finds, `most` at most: an app's own whose name holds it first, then the rest as the picker finds them. */
export function shortcodeFound(items: readonly EmojiItem[], typed: string, most = 8): EmojiItem[] {
  const own = items.filter((item) => item.picture && item.name.toLowerCase().includes(typed));
  const rest = emojiFound(items, typed.replace(/_/g, ' ')).filter((item) => !own.includes(item));
  return [...own, ...rest].slice(0, most);
}

/** The emoji a finished shortcode (`:thumbs_up:`, its two colons typed) is, where one is called exactly that; an app's own stays as it was typed. */
export function shortcodeWhole(items: readonly EmojiItem[], text: string, caret: number): { from: number; emoji: string } | null {
  const found = /(^|[\s(]):([a-z0-9_+-]{2,}):$/i.exec(text.slice(0, caret));
  if (!found) return null;
  const code = found[2]!.toLowerCase();
  const one = items.find((item) => shortcodeOf(item) === code || (!item.picture && item.words.some((word) => word.trim().toLowerCase().replace(/\s+/g, '_') === code)));
  return one && !one.picture ? { from: caret - code.length - 2, emoji: one.emoji } : null;
}

/** `text` with what runs from `from` to the caret made `emoji` and a space after it where none follows, and where the caret is then. */
export function putEmoji(text: string, caret: number, from: number, emoji: string): { text: string; caret: number } {
  const after = text.slice(caret);
  const put = after.startsWith(' ') ? emoji : `${emoji} `;
  return { text: text.slice(0, from) + put + after, caret: from + put.length };
}
