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
}

/** A reaction: an emoji, how many put it, who (as the app names them), and whether the reader is among them. */
export interface Reaction {
  emoji: string;
  count: number;
  who: readonly string[];
  mine: boolean;
}

/** The much-used emoji, one to a line: the emoji, then its words, the first what it is called. */
const WRITTEN = `
👍 thumbs up,yes,agree,like,good,ok
👎 thumbs down,no,disagree,dislike
👏 clapping hands,applause,well done
🙌 raising hands,hooray,celebrate
🙏 folded hands,please,thanks,pray
👋 waving hand,hello,hi,bye
👀 eyes,looking,watching,seen
💯 hundred points,perfect,full,score
✅ check mark,done,yes,complete
❌ cross mark,no,wrong,fail
⚠️ warning,careful,caution
❓ question mark,question,unsure
❗ exclamation mark,important,alert
🔥 fire,hot,lit,urgent
✨ sparkles,new,shiny,magic
🎉 party popper,celebrate,tada,hooray
🚀 rocket,launch,ship,fast
💡 light bulb,idea,tip
📌 pushpin,pin,important
📎 paperclip,attachment
📝 memo,note,writing,draft
📄 page,document,file
📁 folder,files
📊 bar chart,chart,figures,stats
📈 chart rising,up,growth
📉 chart falling,down,drop
🗓️ calendar,date,schedule
⏰ alarm clock,time,deadline
⏳ hourglass,waiting,pending
🔒 locked,lock,private,secure
🔑 key,password,access
🔧 wrench,fix,tool,repair
🔨 hammer,build,tool
⚙️ gear,settings,config
🐛 bug,error,fault
🧪 test tube,test,experiment
📦 package,box,parcel,release
🏁 chequered flag,finish,done
🎯 direct hit,target,goal,aim
🧭 compass,direction,navigate
🌱 seedling,new,start,growth
🌟 glowing star,star,favourite
⭐ star,favourite,rated
❤️ red heart,love,heart
💙 blue heart,heart
💚 green heart,heart
🧡 orange heart,heart
💜 purple heart,heart
🖤 black heart,heart
😀 grinning face,happy,smile
😃 grinning face with big eyes,happy,joy
😄 grinning face with smiling eyes,happy,laugh
😁 beaming face,grin,happy
😂 face with tears of joy,laugh,lol,funny
🤣 rolling on the floor laughing,laugh,rofl
😊 smiling face,blush,happy
🙂 slightly smiling face,smile,ok
😉 winking face,wink
😍 heart eyes,love,adore
😎 smiling face with sunglasses,cool
🤔 thinking face,think,hmm,wonder
🤨 raised eyebrow,doubt,sceptical
😐 neutral face,meh,blank
😶 face without mouth,silent,speechless
🙄 face with rolling eyes,eye roll
😏 smirking face,smirk
😬 grimacing face,awkward,eek
😮 face with open mouth,surprised,wow
😯 hushed face,surprised
😲 astonished face,shocked,wow
😴 sleeping face,sleep,tired
😪 sleepy face,tired
😅 grinning face with sweat,phew,relief
😓 downcast face with sweat,stress
😢 crying face,sad,tear
😭 loudly crying face,sob,sad
😤 face with steam,frustrated,triumph
😠 angry face,angry,mad
😡 enraged face,angry,rage
🤯 exploding head,mind blown,shocked
😱 face screaming in fear,scream,horror
🥳 partying face,party,celebrate
🤩 star struck,amazed,wow
🥲 smiling face with tear,grateful,touched
🤗 hugging face,hug,thanks
🤝 handshake,deal,agree
💪 flexed biceps,strong,effort
✌️ victory hand,peace,victory
🤞 crossed fingers,luck,hope
👌 ok hand,ok,fine,perfect
👉 pointing right,this,next
👈 pointing left,that,back
👆 pointing up,above,this
👇 pointing down,below,this
☕ hot beverage,coffee,tea,break
🍕 pizza,food,lunch
🍰 shortcake,cake,celebrate
🎂 birthday cake,birthday,cake
🎁 wrapped gift,present,gift
🏆 trophy,win,award,champion
🥇 first place medal,gold,winner
🚧 construction,work in progress,wip
🛑 stop sign,stop,halt
🚨 police light,alert,urgent,incident
🔔 bell,notify,alert
🔕 bell with slash,mute,quiet
💬 speech balloon,comment,talk,chat
🗨️ left speech bubble,comment,said
💭 thought balloon,thinking,idea
📣 megaphone,announce,announcement
📢 loudspeaker,announce,public
🌍 globe,world,earth,global
☀️ sun,sunny,day,weather
🌙 crescent moon,night,moon
🌧️ cloud with rain,rain,weather
⚡ high voltage,lightning,fast,power
❄️ snowflake,cold,freeze,winter
🌈 rainbow,hope
🐢 turtle,slow
🐇 rabbit,fast,quick
🤖 robot,bot,agent,automation
👻 ghost,boo,spooky
💀 skull,dead,dying
🙈 see no evil monkey,oops,shy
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
 * The emoji of `items` found by what was typed, in the order they are offered: those one of whose words begins with
 * every word typed first, then those whose words hold each anywhere. With nothing typed, the ones in `recent` first (in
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
  const begun: EmojiItem[] = [];
  const within: EmojiItem[] = [];
  for (const item of items) {
    const by = item.words.flatMap((one) => one.toLowerCase().split(/[\s_-]+/));
    if (words.every((word) => by.some((one) => one.startsWith(word)))) begun.push(item);
    else if (words.every((word) => item.words.some((one) => one.toLowerCase().includes(word)))) within.push(item);
  }
  return [...begun, ...within];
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
 * The reactions after the reader turns `emoji` on or off: a count up and the reader among who put it, or down and the
 * reader gone (a reaction no one has left taken away); turned on where none was, a new one at the end.
 */
export function toggled(reactions: readonly Reaction[], emoji: string, me: string): Reaction[] {
  const was = reactions.find((one) => one.emoji === emoji);
  if (!was) return [...reactions, { emoji, count: 1, who: [me], mine: true }];
  const next = was.mine ? { ...was, count: was.count - 1, who: was.who.filter((one) => one !== me), mine: false } : { ...was, count: was.count + 1, who: [...was.who, me], mine: true };
  return reactions.map((one) => (one === was ? next : one)).filter((one) => one.count > 0);
}

/** Who put a reaction, as its tip says it: names, the last three of many then how many more. */
export function reactedSaid(reaction: Reaction, name: string): string {
  const who = reaction.who.length > 4 ? [...reaction.who.slice(0, 3), `${reaction.who.length - 3} more`] : [...reaction.who];
  const list = who.length < 2 ? who.join('') : `${who.slice(0, -1).join(', ')} and ${who.at(-1)}`;
  return `${list || `${reaction.count}`} reacted with ${name}`;
}
