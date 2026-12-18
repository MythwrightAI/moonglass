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
