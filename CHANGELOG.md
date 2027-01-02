# Changelog

What changed in moon glass, a version at a time, newest first. The version is written once, in `package.json`;
`./check` holds this file's newest heading to it. An application built on moon glass records the version it was
checked with, and its own check says when the moon glass beside it is another.

## 0.476.0 (2027-01-01)

- While the `Viewer` is open, in both looks, Tab and Shift+Tab now go round inside it, also past a video or a page shown
  in it; before, they walked out to the page behind. Going to another file with an arrow keeps the keyboard in the
  window, so that Esc and the arrows still work. In a narrow window Tab in More actions closes the menu and gives the
  keyboard back to "…".
- In the list of commands Tab stays in its box, and in the sheet of keys it goes round inside the sheet.
- Nothing looks different. An app that holds the keyboard in these windows itself may leave that out, and need not.
- The copyright line of `LICENSE-MIT` names "The moon glass authors". An app that shows the kit's licence shows this line
  from now on.

## 0.475.0 (2027-01-01)

- The messaging app can say that it does not know how many things wait on the reader: `MessagingSource.waiting()` may
  answer null, which is not none. The main conversation's line then has a quiet `?`, read out as "how many wait on you is
  not known", in place of what is unread there; on a phone the way back to the list says the same. A press on the line
  goes to the main conversation, and the key to the next unread conversation does not go by it. An app that answers a list
  has nothing to change, unless code of its own reads `waiting()` of a `MessagingSource`: that has to allow for null, and
  the compiler says where.

## 0.474.0 (2027-01-01)

- With `CommentedText` too, what is read now stays where it is on the screen when a new version of the text adds, takes
  away or changes words above it; before, it jumped by as much as was added. Comments, half-written answers and the
  keyboard stay as they are. An app that puts the words back itself is not moved twice, and one that goes to other words
  as it draws a version stays there. An app has nothing to do.

## 0.473.0 (2027-01-01)

- In `StagePicks` a thing is made larger and smaller by the keys too. With one chosen and an `onChange`, Ctrl (⌘ on a
  Mac) and → or ← make it a step wider or narrower, ↓ or ↑ taller or shorter, ten steps with Shift. Its upper left corner
  stays, one that keeps its proportions grows as a whole, and the new size is read out. Each press is told as
  `onChange(changes, "Resize")`, to be kept or refused. A locked or a turned thing keeps its size, and why is read out.
  Before, these keys went on to what is round the stage; with none or several chosen they still do, as Alt with an arrow
  does always.

## 0.472.0 (2027-01-01)

- In a drawing of marks a shape given as a `path` can go from its old outline to its new one as softly as shapes go from
  place to place, so that an arm and the stick in its hand move as one. An app asks for it shape by shape, with `bends`;
  both outlines are written with the same letters and as many numbers, and one with an arc changes at once. Drawings that
  do not ask for it move as they did, and an app has nothing to do. The same is in 0.438.1, a version of its own beside
  this line, where a path that bends could not yet also say `angle` or `from`.

## 0.471.0 (2027-01-01)

- A `MessageList` read at its end now shows a message taller than its room from its first line as it comes, and a line
  of the app's own likewise; before, one saw its foot and had to scroll up. It then stands still until one scrolls to
  the end again. Of several that come at once it is the first tall one. One's own message, a conversation as it is
  opened, a list scrolled up and an answer that grows line by line go as before. So do the messaging template and its
  threads. An app that scrolls to such a message by itself can leave that out.
- Such a message, seen from its top, is now told as read by `onRead`; seen from its foot it never was.

## 0.470.0 (2027-01-01)

- In the messaging template the keyboard is no longer lost on the way to a board: by a card or a link in a conversation,
  by the keys to the next conversation, by the search, by an address, or from the list where a narrow window shows one
  screen at a time, it is on the board, or on the card where the
  board gives it to one. Nothing changes by a finger.
- A card of the kit's `Board` that moved to another column while it was open has the keyboard again once it is closed,
  in its new column and brought into sight; so is a card of the app's own drawing that carries `data-thing` and stands
  elsewhere than it did. An app has nothing to do.

## 0.469.0 (2027-01-01)

- Where many lines of an `Outline` are opened at once (Expand all) and each fetches what is in it, answers that come close
  together are drawn together, and no longer the whole outline once for each: with 135 lines it was drawn 137 times and is
  now drawn a few times. An answer waits for the others at most a twentieth of a second, a slow one holds up none of them,
  and one line opened alone shows what is in it as soon as it comes, as before. An app has nothing to do.

## 0.468.0 (2027-01-01)

- With `CommentedProse` in the margin (the default) or with `layout="list"` too, what is read now stays where it is when
  a new version of the page adds, takes away or changes words above it; in the list, so does the line that is read.
  Anything else that grows or shrinks is held by the browser as before.

## 0.467.0 (2027-01-01)

- With `CommentedProse layout="under"`, what is read now stays where it is when a new version of the page adds, takes away
  or changes words above it, is not moved twice by an app that puts it back itself, and a long thread that moves with its
  words keeps its earlier comments shown.

## 0.466.0 (2026-12-31)

- `StagePicks` is laid over a stage the app draws (a canvas, an SVG, a `SceneView`): things on it are pointed at, chosen,
  carried and pulled larger by the pointer, a finger and the keys, also while it plays, snapping to each other. The app
  says what is there (`things`), draws what is moved (`onShow`) and keeps or refuses it (`onChange`); something dragged in
  from beside is told with where (`accepts`, `onDropped`).
- A frame or thing pulled by a handle holds only the side that moves to the smallest (8), and never to more than it had:
  on `FrameCanvas` a thin frame no longer grows on the side nobody pulled.
- `SceneView` says where its marks are: `onReady` is given `places`, to be asked at any moment for each mark's key,
  words, box and turn as they were last drawn, half way through a glide too (`MarkPlace`). It draws nothing by itself.
- `CanvasMarks` outlines a turned box: a selected or pointed at box may have an `angle`, its name standing upright over
  the box round it, with no handles. Without one it is drawn as before.
- The rules for picking, carrying and pulling things on a stage an app draws (`thingAt`, `carried`, `pulled`,
  `handleAt`, `fittedIn`, `roundOf`, `StageThing`) come with it (decision 0237). The scene is accepted (0212). An app has
  nothing to do.

## 0.465.0 (2026-12-31)

- `SwatchList`: a list of an app's own colours, each with a name and how often it is used. A colour is changed in one place,
  shown as the hand moves and kept as one step of Undo; it is renamed, added, put in order by a drag or by Alt and the
  arrows, and used for what is chosen by a press on its name. One that is used, or may be, is not taken away before it is
  asked what is to stand in its place: another named colour, or the bare one. Where the app does not know how often a
  colour is used, the list says so. What uses a colour holds its id, so a new name loses nothing.
- The colour picker offers an app's named colours first, by name, and what is picked stays tied to the name: `swatches` of
  `ColourField`, `Swatch`, `SwatchPair` and `ColourPicker` takes them beside bare colours. One chosen is told by its id to
  `onNamed` and not to `onChange`; `named` is the id a value is tied to, marked in the picker and said at the field. Changed by
  hand, `onChange` is told and the app lets go of the name. With bare colours alone nothing is different.
- For the app's side of it: `NamedColour`, `usesOf`, `namedColour`, `nameFree`, `colourChanged`, `colourRenamed`,
  `colourAdded`, `colourRemoved` and `coloursOrdered`.
- `Swatch onClosed`: told once as its picker closes, with the colour it was left at and the one it opened with. A picker
  that is fading away no longer changes its colour, as an Esc in the same instant as the Enter that kept it could. Esc puts the
  old colour back also where the app draws what it is told a frame later, and tells nothing where nothing was touched. An app
  has nothing to do.

## 0.464.0 (2026-12-31)

- A timeline can hold moments beside its spans (`Timeline.moments`): what happens at one time, on a track, on its own or
  belonging to a span, which it goes with and stays inside. `TimelineView` draws each as a diamond over the spans, or as
  the app says by `moment`, and it is chosen, dragged, snapped to and moved by the keys as a span is; `onPointMoment`
  tells the one pointed at. `addMoment`, `moveMoment` and `removeMoments` change them, the edits of spans take them along,
  `snapPoints` and `lengthOf` count them, and `spanOrMomentBeside` goes from one thing to the next. A line without moments
  gets what it had: an app has nothing to do.
- A span on a locked track can no longer leave it: `moveClip` gives the line back, as `trimClip` does. The arrows ↑ and ↓
  on a chosen span of a locked track moved it to another.

## 0.463.0 (2026-12-31)

- A board in the messaging template's list can be of the app's own kind. A kind registered in `things` draws it in the
  middle with `board` (else with `opened`), its `foot` or the thing's acts under it, and its cards open beside it; a kind
  nobody draws is the thing's `says`, else its title, where the middle stood empty before. An app gives its cards
  `data-thing` so that the keyboard comes back to them.
- A board's body can be given the keyboard, a plain board's too: one more stop for Tab before its cards. A list of tasks
  with `acts` has them at its foot in the middle, as it has at the right, and an app that draws `tasks` its own way (`board` or
  `opened`) has its drawing in the middle too. Nothing to do otherwise.
- What was opened by a press gives the keyboard back to what was pressed, also where the browser gave that no keyboard: in
  Safari, and on a card among words just marked.

## 0.462.0 (2026-12-31)

- With comments under their words (`CommentedProse layout="under"`), the text being read stands still as another comment
  is begun, written in, sent or cancelled, and as somebody else's arrives. The page went on holding the last comment line
  pressed, long after it was closed, and a new box opening over that line pushed everything above it up. A line or marked
  words pressed are now held only while what they were pressed for is drawn; a new comment holds the words it is about;
  and where what stood first in sight goes (its line resolved, its thread folded), what is under it stays. An app has
  nothing to do.

## 0.461.0 (2026-12-31)

- Ctrl+A (Cmd+A on a Mac) marks the words one is reading, and not the whole page behind them: a menu's words, a code
  block or a table in a text, what a block of code printed, a text file opened large, a document with comments or one
  written beside how it reads, what a dialog says, and in the messaging template what is opened and the line at the top of
  a conversation read whole. No button's own words are copied, nor the
  comments that stand under a document's words; with the keyboard in one of them, that one is. A box to write in, a table of rows and a list whose lines
  are chosen work as before, and so does the page with the keyboard on nothing in particular.
- `markOwnWords(event, element)` does the same in an app's own pane; `marksWords` says which press it is.
- An app that binds `mod+a` itself: with the keyboard on one of those, the key is now theirs.
- A log, a difference, code that is only read, a value's tree and a list of messages mark as before: they draw only the
  lines in sight.

## 0.460.0 (2026-12-31)

- A notice stays long enough to be read: a third of a second for each of its words, where that is more than it had. In the
  corner (`app.toasts`) up to 10 words stay 3.5 s as before, and 18 words 6 s. An error, or one with a button such as Undo,
  stays 7 s as before, and longer from 22 words on. Pointed at or with the keyboard on it, it waits as before.
- The line at the foot of an app made from a template (`kit.say`) stays by the same rule, where it was 2.6 s whatever it
  said: 3.5 s at the least, so the short ones stay longer too, and 18 words 6 s. A new line still takes the old one's place
  at once.
- A time the app gives a notice (`ms`) wins, as before. An app that gave one only so that a long notice could be read may
  take it out. An app has nothing else to do; a check of its own that waits until a notice has gone may have to wait longer.
- `lifeOf` takes the notice's text as a second argument, and gives what it gave without it. The third of a second is
  `TOAST_WORD_MS`. Words are counted in languages written without spaces too.

## 0.459.0 (2026-12-31)

- `CommentedProse layout="under"`: in a narrow place, each thread stands under the words it is about, folded to one line
  (the words cut short, how many comments, who spoke last), and opens there with its reply box. In a list it is under the
  item; for a table, a quote or code, under the whole of it. `margin` and `list` are as they were, and an app has nothing
  to do.
- The messaging template looks different here: a document's comments are no longer listed after its words but stand under
  them.

## 0.458.0 (2026-12-31)

- In the `messaging` template, closing what was opened gives the keyboard back to the card, link or message it was opened
  from in a narrow window too, where it went to the message box. It is so by ×, ‹, Esc and Back, at any width, and where the
  message was drawn anew meanwhile: then to its card, or to the message itself. The conversation stays where it was.
- One thing opened from another gives it to the first one's card once both are closed. A message's Reply that is out of
  sight by then gives it to the message; until now the keyboard was nowhere.
- A thread opened by a link from outside or an address, which no message opened, ends in the message box as everything else
  opened so does, and no longer on the message it is of. Under a finger nothing is given the keyboard there, so that no
  phone's own comes up. An app has nothing to do.

## 0.457.0 (2026-12-31)

- A menu that only has words to read, such as why something was refused, can open: say `toRead: true` where it is
  registered, and give the words as a `heading` with `note`. Until now the button was pressed and nothing happened.
- The keyboard is on the first words as it opens, so a screen reader reads the menu's title and them, and they can be marked
  and copied. Esc, Enter, Space, Tab, a press on its button and a press elsewhere close it, and the keyboard is back on the button, unless the
  press gave it to something else. The arrows scroll it where it is taller than the window.
- If a line to choose comes while it is open, it is a menu like any other from then on.
- Without `toRead` nothing changes: such a menu does not open, and neither does an empty one. An app has nothing to do.

## 0.456.0 (2026-12-31)

- A comment half written is no longer lost. In `CommentedProse` and `CommentedText`, going from thread to thread keeps
  what is written in each box, and a new comment keeps its words as a thread is opened, from the page or by the app's own
  list. Beginning a new comment on other words takes its words along, as before. Cancel lets them go. Words sent and
  refused come back, though the box was gone by then. An app has nothing to do.
- New option `drafts` on both: give each text a store of its own, `commentDrafts()`, and what is half written, and the
  thread that was open with words in it, are there again after the comments are closed and drawn anew. A new store in its
  place lets go of everything, as when somebody signs out. Words only: files added and not sent are not kept, and nothing
  is kept over a reload.
- `Composer` has `returned`, by which refused words are put back into the box drawn in place of the one that sent them.
- In the `messaging` template, comments on a document keep what is half written: closed by ×, Esc or Back, with another
  channel read in between, and all of it let go of when nobody is signed in any more.

## 0.455.0 (2026-12-31)

- In the `messaging` template, the line that says what a conversation or a board is for can be read whole where it is cut
  short: pointed at or reached by Tab it says all of it in a tip, and a press, Enter or Space opens it whole under the line,
  where it can be marked and copied. A press again or elsewhere closes it, and so does Esc, which then closes nothing else.
  Where the line fits it is words alone, as before.
- Beside a long name the line keeps 44 px, enough to be pressed, and the name ends in three dots. What the line opens then
  says the name whole too.
- The line is no longer in the faintest grey: it is 4.5 to 1 or more on the page in every look, dark and light. Pictures an
  app keeps of its own messaging pages change there. An app has nothing else to do.

## 0.454.0 (2026-12-31)

- Menus look different, in every look, dark and light: the small words under a line's name, the words at its end and the
  keys there are stronger, so that they can be read, and stronger again on the line that is lit. Headings, quiet lines and
  lines that cannot be pressed are as they were, the names of the lines stay the strongest, and nothing changes its size or
  place. An app has nothing to do.

## 0.453.0 (2026-12-31)

- In the `messaging` template, the line under the first screen's box can offer several things to press: `press` in what
  `quiet()` answers takes one, as before, or a list, drawn in the app's order. They stand apart, go on to a next line where
  there is no room, and are each a finger tall under a finger. The labels in a line must differ. An app that gives one has
  nothing to do: its line is as it was, to the pixel.
- The box no longer moves as things to press come or go, where the first fits beside the words. For that, a line of an app's
  own words with nothing to press keeps the room of one, so the box over it stands 6.5 px higher than before, and 14.5 under
  a finger.
- `now`, the time the `messaging` template stands at for pictures that stay the same, holds with an app's own source too: it was
  taken for the sample alone. An app that gives none goes by the clock, as before.
- With motion reduced, the stars behind the messaging app are now also cleared from behind words that come or grow later.

## 0.452.0 (2026-12-31)

- The words a menu says (a `heading` with `note`, and "Nothing here.") can be read: they are no longer in the faintest
  grey, and are 4.5 to 1 or more against the menu in every look, dark and light.
- They can be marked with the pointer and copied, and the menu stays open meanwhile. The lines that can be chosen are as
  they were.

## 0.451.0 (2026-12-30)

- The `messaging` template has empty space behind it: bright on the first screen, going forward once as the reader's
  first words are sent, faint behind what is read. Settings, under Look, has a line Stars that turns it off; no stars are
  drawn over a light ground. An app that wants none says `backdrop: 'none'`.
- A template's `choices` also holds a text option to its names, and a template's parts are handed `kit.kept`, where a
  person's choices are kept between visits.

## 0.450.0 (2026-12-30)

- In a `StorageSection` or an `AmountBar`, a part keeps its colour when the sizes change: the colour goes by its place in the
  app's list, no longer by its size. The bar and the names under it still go from the largest to the smallest.
- A part whose amount is 0 keeps its place in the list, so the others keep their colours. As before, it shows neither in the
  bar nor among the names. Keep the list in one order and leave empty parts in it.
- Where an app does not give its parts from the largest down, their colours change once with this version. Apps have nothing
  to do.

## 0.449.0 (2026-12-30)

- A fifth backdrop, `space()`: empty space with few stars and a slow drift forward. `quiet`, 0 to 1, says how quiet it
  is; `rush()` on the layer's handle takes the view forward for a moment; with motion reduced the stars stand still; over
  a light ground none are drawn unless the app says `onLight: 'faint'`. It is in the backdrop's controls as Space. An app
  that switches over `BackdropName` itself has one name more; otherwise apps have nothing to do.

## 0.448.0 (2026-12-30)

- A new template, `messaging`: one box in the middle of an empty page, and from the first words on a messaging app. The
  conversation with one main agent is home; the channels and boards where the other agents work are listed under it. A thread,
  a document, a board or a person opens at the right, one at a time. What waits on the person comes to home as a message, with
  a link to where it was asked. There is a search over everything, a day to go to, a link to each message and an archive. On a
  phone each part is a whole screen, and Back goes between them.
- An app hands the template its own source, settings and kinds of card, and none of the sample's words are then left
  (`docs/templates.md`). The other five templates are as they were.
- A template may fill the window itself, with no bar and no menus: `chrome: { bare: true }`.
- `MessageList` takes lines of the app's own among the messages (`own` and `ownLine`), and a message `marked`. A message may
  say it is not known whether it arrived (`unsure`). A `Board` can bring a card into sight (`reveal`), and
  `app.places.restart` begins a tab's walk again.
- In a `MessageList` under a finger, what may be done with a message is no longer shown for the one last tapped as well as the
  one with the keyboard: one message's at a time. With a mouse nothing changes.
- A message revealed in a list while another had the keyboard now gets it; before, the keyboard went back to the other.
- Apps have nothing to do.

## 0.447.0 (2026-12-30)

- A new line of code can start under the one before: with `indent={4}` on a `CodeView`, Enter keeps the line's spaces,
  in Python goes a step further in after a line that opens a block, Backspace among those spaces goes back a step, and
  Tab goes by the same step. One Undo takes back a new line and its spaces together. An app that does not say `indent`
  keeps the box it has. Offers of an app's language no longer open after Tab, or after a new line or a paste that reaches
  into the room below.
  Apps have nothing to do.

## 0.446.0 (2026-12-30)

- A box in a graph can stand beside its place: an app says how far with `beside`, up to 240 px each way, and the place
  keeps a dot with a thin stem to the box, such as an event on a time line with its box above or below. Lines between
  things go from dot to dot. A thing's picture can have a size of its own, such as smaller ones for a quieter row. An
  app that says neither sees what it saw before. Apps have nothing to do.

## 0.445.0 (2026-12-30)

- A guided tour shows what it points at. A part in a folded panel, behind another tab, in a panel that was closed or put
  away, in a closed section or far down a list is brought into sight, also over older prototypes. A step may name the
  panel with `within`; where it names none, the page tries its panels and puts back the wrong ones. A step that waits
  goes on only once the thing can be seen, and `withTourScript` now writes the page's side ahead of the page's own
  scripts. What a tour opens stays open. An app that unfolds panels itself for a tour may take that out.

## 0.444.0 (2026-12-30)

- A graph's boxes can show long titles whole: with `titleLines={2}` or `{3}` a title is broken between words and its box
  grows taller. And with `next` the arrow keys go where the app says, such as to the next event in time, with the view
  following. An app that says neither sees what it saw before. Apps have nothing to do.

## 0.443.0 (2026-12-30)

- A play can open an app's page at an address with something after the question mark, such as `?event=landing`, so an
  app can try out its links. Every other address is still not there. Apps have nothing to do.

## 0.442.0 (2026-12-30)

- A graph's small pictures can be larger: an app says one size for them with `pictureSize`, up to 320 by 240 px. And
  with `rest="lit"` nothing goes faint while one thing is chosen or pointed at. An app that says neither sees what it
  saw before. Apps have nothing to do.

## 0.441.0 (2026-12-30)

- The playback bar can be used with a finger. On a phone or a tablet its buttons, speeds and time line are 44 px tall, and
  a top bar with no room for that gives the bar a row of its own. Touching the time line changes nothing until the finger
  goes along it or lifts, so scrolling the page over it moves nothing, and a touch the system breaks off leaves the place
  where it was. With a mouse, a pen or the keys nothing changes. An app with rules of its own for this, such as larger
  buttons or telling a scroll from a drag, as MoonForge has, may take them out.

## 0.440.0 (2026-12-30)

- In a moving picture of simple shapes, one shape can now become several: a new shape can come out of another, and goes
  back into it when you step back. A shape can also stand turned at an angle, such as a lever or a hand of a clock, and
  turn smoothly to a new one. Pictures that use neither look and move as they did. Apps have nothing to do.

## 0.439.0 (2026-12-30)

- Marking a line of code in a long page no longer gives the panel a second scroll bar, with the page 12 px narrower. The
  same could happen with page numbers, a plain list of values, a list of steps standing alone, a moving picture, a list
  of messages that reads out new ones and a very low timeline. The words a screen reader reads out are as they were. Apps
  have nothing to do. An app that put `position: relative` on `.mg-code` itself, or `overflow: hidden` and
  `white-space: nowrap` on `.mg-code-marks`, may take them out.
- What an app itself places with `position: absolute` in a code's head or in a cell of a `FigureTable`, with nothing
  positioned of its own round it, is now placed by that code or table, no longer by something further out.

## 0.438.0 (2026-12-30)

- A graph whose places the app gives can now be very large. The app hands over only what is in sight: it is told what
  that is as you move and zoom, and says how large the whole is, so that showing all of it still works. One thing can
  stand for many, showing how many, and opening it takes you nearer. All graphs draw only what is in sight, so a large
  one zoomed in moves smoothly. In a graph of more than sixty things with titles under dots or beside small squares,
  zoomed in, the titles are now those of the things you see. Apps have nothing to do.

## 0.437.0 (2026-12-30)

- A box in a graph can hold a small picture made of simple shapes. It stands still in every box, and plays once in the
  one you choose, slowly enough to follow; choose it again to see it again. With motion turned off nothing plays. A
  drawing outside the graph can now glide as slowly as an app says, softly at its start or end, and can be a picture
  alone that the keyboard passes by. Graphs and drawings that ask for none of this look and move as they did. Apps have
  nothing to do.

## 0.436.0 (2026-12-30)

- A graph can now stand where the app puts it, so that left and right can mean something. A thing can be a box with a
  title and a second line, read without choosing it first; boxes never cover one another, and where there is no room a
  thing is a dot until you zoom in. A line can be dashed and can have an arrowhead. An app can also choose a thing and
  have the view glide to it, be told of a press on a line, and have a zoom stretch the graph sideways only. A graph that
  asks for none of this looks as it did. Apps have nothing to do.

## 0.435.0 (2026-12-29)

- In a narrow window or on a phone, Undo still works in a panel that was put away and shown again: you can take back
  what you wrote before you went to look something up. It still ends where a panel changes its place, as when the window
  is made wide. Apps have nothing to do, but a check of their own that waits for that panel to leave the page now waits
  for it to be hidden.

## 0.434.0 (2026-12-29)

- What you wrote in a panel is still there after it was folded or put away, also in a narrow window or on a phone: the
  words, the place you had scrolled to and what you had opened are as you left them. An app that stopped something as
  its panel was put away has to know, and can have a panel taken down as before with `putAway: 'down'`.

## 0.433.0 (2026-12-29)

- A conversation read at its end stays at its end as pictures in it load, one or many, fast or slow. Before, the newest
  words could be left out of sight. A log that follows its foot no longer stops following when a line grows just as new
  lines come. Whoever has scrolled up stays where they are. Apps have nothing to do.

## 0.432.0 (2026-12-29)

- A letter in written text can now stand lower or higher, as in vₙ and x²: write `v<sub>n</sub>` and `x<sup>2</sup>`.
  It works in pages, messages and comments, and the lines stand as far apart as before. Copied as plain words they are
  just the letters, x2. Everything else written in angle brackets is still shown as you wrote it. Apps have nothing to
  do; one that reads the values of the Markdown reader itself meets two new kinds, `sub` and `sup`.

## 0.431.0 (2026-12-29)

- Reading a conversation at its very top, you now stay at the message you were reading as older ones are loaded, also
  where they are of the same day. A run's log keeps your place in the same way. Apps have nothing to do.

## 0.430.0 (2026-12-29)

- In a narrow window or on a phone, what you open in the middle is now there to see. A panel shown over the middle goes
  away as you open something, by any way of opening it, and what you opened has the keyboard. Before, the panel stayed
  over it and what you typed went where you could not see it. A key that shows or hides something that was covered shows
  it first. An app that opens something by itself while somebody writes can keep the panel and the keyboard where they
  are, with `openView(id, { behind: true })`. In a wide window nothing changes.

## 0.429.0 (2026-12-29)

- A curve with points to drag can now tell the app where a point is while you drag it, so that what the curve changes, as
  a photo's light, can follow at once. Letting go is still one change, and Esc leaves things as they were. Apps that do
  not ask get what they got before.

## 0.428.0 (2026-12-29)

- You can now go on writing while a panel opens or closes beside the one you are in. No letter is lost, and the caret,
  what you had marked and how far you had scrolled stay as they were; a page shown in a panel is not loaded again. Undo
  of what you typed before is still lost in a panel that moves a level in the layout. In a browser that cannot move a page
  without loading it, a page in a panel is loaded again as before. Apps have nothing to do, and can take out their own
  ways round this.

## 0.427.0 (2026-12-28)

- When you send a message, the conversation now goes to it, also if you had scrolled up to read something older, and
  stays there so that you see the answer. You go on writing where you were. Somebody else's message still moves nothing
  while you read further up. Apps say who the reader is (`me`) to their lists, a thread's too, and may take out a
  scroll of their own for this.

## 0.426.0 (2026-12-28)

- On a light page you can now read every speed in the playback bar, and see which one is chosen, in the bar and in the
  small list it folds into. They are drawn like the choices in a panel. Dark looks are as they were. Apps have nothing
  to do.

## 0.425.0 (2026-12-28)

- On a light page a slider now shows how far it goes: the rest of its line has a thin edge, and its knob is in the app's
  colour. The choices beside it stand on a very light ground in words that can be read, and the chosen one has a ground
  and an edge of its own. Dark looks are as they were. Apps have nothing to do.

## 0.424.0 (2026-12-28)

- In a long side panel, the sentence that says why a move was refused now stays in sight: it holds at the top while the
  list scrolls under it, under a heading that stays, and the line you were moving by the keys is not hidden behind it.
- A press on the sentence puts it away, and so does beginning to drag a line. Apps have nothing to do.

## 0.423.0 (2026-12-28)

- A menu inside a menu now opens when you rest the pointer on its line, also where the line was already lit because the
  menu was opened by the keys.
- The sentence over a tree of pages that says why a move or a change was refused no longer stays for ever. It goes at
  your next press or key in the tree, or five seconds after the pointer is off it and the tree. It stays while you point
  there, so that no line moves away under the pointer, and after a drag you see it.
- An app may change the five seconds with `outline-refusal-ms` (0 keeps the sentence until the next press or key), or
  leave the sentence out with `show={{ refusal: false }}` where its `onRefused` says it its own way. Apps have nothing
  to do.

## 0.422.0 (2026-12-28)

- What stands over a message box no longer moves as you delete in it: a conversation, a log or a page stays still for a
  letter, and moves once, by as much as the box changed, for a line. Before, a conversation read a little above its
  end was thrown down at a Backspace.
- An app that gave the box `field-sizing` to hide this may take it out. Apps have nothing else to do.

## 0.421.0 (2026-12-28)

- Going to a change in a comparison that is too tall for its box or the page now shows it from its first line, also
  where many old lines stand over the new ones. Where one line was put for another, the changed words stay in sight.
- The orange mark at the edge has moved: it stands on the first line of the change. Before, where lines had only gained
  words, it stood on the first new line. Apps have nothing to do.

## 0.420.0 (2026-12-28)

- Going to a change in a comparison shows it from its first line, also where its lines only gained words and the old
  ones stand over the marked line. Where there is not room for all of it, the marked line stays in sight. Apps have
  nothing to do.

## 0.419.0 (2026-12-28)

- A solid bar an app lays over a 3D model, a simulation in three dimensions or a drawing made on the graphics card, a
  message box at the foot of a phone say, no longer leaves a strip of that picture missing elsewhere on it. Apps have
  nothing to change. One that draws its own canvas with `acquire` can ask for the same with `keepWhole`, from `src/gpu`.
- This was seen, and is mended, with software drawing only, in a browser without a graphics card. Nobody has looked on
  a phone or a machine with one.

## 0.418.0 (2026-12-28)

- A changed file drawn in several pieces can be gone through with one key: put the pieces inside the new `DiffPieces`,
  and n, p, F7 and the arrows go on from one piece to the next, the change scrolled into sight. Apps that do not use it
  have nothing to do.

## 0.417.0 (2026-12-28)

- A solid bar right across the foot of the window no longer takes a strip of the moving picture behind a page away at
  the top, nor one at the head a strip at the foot. 0.412.0 left this case: there the strip only turned from white to a
  flat dark. An app that let its bar show a little through to avoid it may make the bar solid again.
- This was seen, and is mended, with software drawing only, in a browser without a graphics card. Nobody has looked on
  a phone or a machine with one.

## 0.416.0 (2026-12-27)

- In a long list of choices (a select, a coloured choice, offered tags, a box of pills) the line the arrow keys are on
  stays in sight, and a list opens with the choice made now in sight. The mouse never makes a list scroll.
- A small colour square closes its picker as the keyboard leaves it, keeping the colour. Apps have nothing to do.

## 0.415.0 (2026-12-27)

- A cell of a wide table reached with the keys is now seen whole: the table scrolls until it stands clear of the + that
  adds a field, of the buttons held at the right edge and of the fade before them. A cell wider than its place is shown
  from its beginning. A press scrolls no further than it has to, so a double press still lands on the same cell.
- On a narrow table drawn as cards, a long field name ends in three dots before its value. Apps have nothing to do.

## 0.414.0 (2026-12-27)

- The sentence that says why a field refused something can be read while the field's list, calendar or picker is open:
  it opens under the sentence, or over the box, and is made shorter in a window too low for either.
- A box of tags closes its list, and a colour field its picker, as the keyboard leaves it, so two lists are no longer
  open at once. A list is no longer a stop for Tab of its own.

## 0.413.0 (2026-12-27)

- A table too wide for its room now fades before the + that adds a field and before the buttons held at its right edge,
  as a table with neither already did: its columns are no longer cut hard through words there. The fade goes once the
  table is scrolled to its end. Apps have nothing to do.

## 0.412.0 (2026-12-27)

- Where a browser draws without a graphics card, a moving picture behind a page is whole again: a black or white patch
  showed in it for a code box that scrolls, or a square picture drawn on the graphics card, as far from the foot of the
  window as that stood from its top. An app that clipped its own box to hide this may take that out.
- It costs processor time while such a page rests: about 14% more (1843 ms a second without, 2104 with), at the same
  30 pictures a second. That was measured with software drawing only. The change applies wherever the picture is drawn
  with WebGL2, with a graphics card too, and nobody has measured it on a machine that has one.

## 0.411.0 (2026-12-27)

- A comparison of two texts can begin at any line of a file, on each side: `DiffView` takes `olderFrom` and
  `newerFrom`. The margin, comments under a line, choosing a line and what a screen reader hears go by those numbers.
  Nothing changes for an app that says neither.

## 0.409.0 (2026-12-27)

- What is typed while a message is being sent is no longer lost, in the message box and in the boxes of replies and
  comments. Once it is taken, only what was sent leaves the box, and only the files sent. Refused, a message cleared at
  once comes back before what was typed since, on a line of its own, its files before the newer ones. The keyboard goes
  back to the box only if nobody has gone elsewhere, and a word being put together by an input method is not cut off.
- On a phone, where the keyboard holds the word being typed until a space, a sent message still leaves the box as it is
  answered and Send is free at once. Only where more has been typed since do the words wait for that word; Send pressed
  meanwhile changes them first, and after a taken message sends what is left.
- A file that a reply's box is answered about late is written into the reply without taking the keyboard from where the
  person has gone.
- A reply, a new comment or a new pin's box that has been written in since stays open. A reply whose sending breaks off
  with an error says why and can be sent again. An app has nothing to change; see the note for `onTaken`.

## 0.408.0 (2026-12-27)

- A hint too long for an empty message box one line tall stays on that line and ends in "…", where its second line was
  cut through; pointing at the box, or reaching it by the keys, shows it whole. That does not come while one writes:
  not after the box is pressed or written in, nor where an app gives it the keyboard, until the keyboard leaves it. A box
  that holds more lines while empty wraps the hint as before, and what is written wraps as ever. An app has nothing to
  change.

## 0.407.0 (2026-12-27)

- A board whose cards are as tall as their faces no longer draws itself without end where a picture made a column just
  too tall without its scroll bar: the bar came, the cards got narrower and shorter and fitted, the bar went, and round
  again. Such a column now keeps the bar's lane until its cards or its size change, or a card gets shorter by itself.
  An app has nothing to change.

## 0.406.0 (2026-12-27)

- When somebody else changes the field you are typing in, your letters now stay, and a line under the box says what they
  wrote: "Changed to “…” meanwhile. Enter keeps yours, Esc takes theirs." This is in a thing's details and in a title
  written in place, where the app says which thing it shows (the new `thing` of `Inspector` and `TitleField`). With
  nothing typed, their words are written in at once, as before. Opening another thing in the same place shows that
  thing's words and tags, and carries nothing over, so a tag can no longer be written into the wrong thing. An app that
  does not say `thing` behaves as before. A `TagBox` or a `PillBox` used by itself needs a `key` of the thing.
- Letters not yet saved are still dropped when the app itself opens another thing, as by a key. To have them saved
  first, the app leaves the box (`document.activeElement.blur()`) before it changes `thing`.

## 0.405.0 (2026-12-27)

- A table no longer pulls the keyboard back when the answer to a saved cell or an added row comes late. Whoever has gone
  on to another box, outside the table or one the app draws in it, stays there, and the next cell is chosen all the same.
  A new row asked for while a cell was being saved is then chosen and not written in. Where the keyboard is still in the
  table, or nowhere, it goes on as before. An app has nothing to change.

## 0.403.0 (2026-12-27)

- What you type or choose in the other boxes that save by themselves now stays while the change before it is still being
  saved: a title written in place, what a choice means, a day and a number in a form, tags and a list chosen in order. A
  colour written by hand is no longer written out in full halfway through, so six letters stay six letters. In a table,
  the table's own keys pressed while a cell is being saved wait and are done in the next cell; the app's shortcuts, and
  what it draws in the table, get theirs at once, and Esc ends the waiting. Esc in a day or a number puts back what the
  app holds where it has not taken what was sent, and a dialog round the box stays open for that press. An app has
  nothing to change.

## 0.402.0 (2026-12-27)

- A card on a board opens at the first press, also where it was cut at the foot, the top or the side of its column. A
  pressed card is no longer brought whole into sight, and the wheel and a finger scroll on past it. The arrow keys, Home
  and End bring their card whole into sight, also on a read-only board with cards as tall as their faces. A board that
  shows any card now always has one that Tab reaches, and keeps it drawn when you scroll away, so the keyboard stays on
  it. An app has nothing to change.

## 0.401.0 (2026-12-27)

- In a thing's details, what you type in a box while the change before it is still being saved now stays, however slowly
  or in whatever order the server answers: on one line, on many lines and in a day. Enter saves it, Esc puts back what
  you saved last, and typing the old words back is heard. A box you have typed nothing in since comes to show what the
  app holds, and a refused choice goes back. Enter and then leaving the box saves once. An app has nothing to change.

## 0.400.0 (2026-12-27)

- A message of very many quotes or lists in each other can be read past: beyond eight, the words move no further to the
  right. Wide code or a wide table in a task stays in its own box instead of widening the message. A very long run of
  spaces, very many short lines and other long runs in a message or a written table are now read at once, where they held
  the window up for seconds. An app has nothing to change.

## 0.399.0 (2026-12-27)

- In a side panel where several lines can be chosen, a plain arrow, Home or End now ends the choice, as in most file
  lists, and only the line gone to stays chosen. Shift and an arrow still grows the choice, Ctrl and an arrow still moves
  without changing it, and where Space alone chooses lines the choice stays as before.

## 0.398.0 (2026-12-27)

- In a box of code one writes in, Esc and then Tab now goes on to what stands under the code, so it can be reached with
  the keyboard alone, and Enter goes back to writing where one was. An app has nothing to change.

## 0.397.0 (2026-12-27)

- A page with very many tags that are never closed no longer holds the window up while it is shown or its colours are
  read, nor does pasting such pictures into a message box or counting the words of a document with such links. A preview
  writes its page once, not at every draw. A page with a capital İ no longer shows "/body>" at its foot. An app that
  keeps such pages away from the kit may take that guard out.

## 0.396.0 (2026-12-27)

- A message with thousands of quote or list marks in a row no longer stops the page that shows it. Quotes, lists and
  footnotes stand in each other up to 100 deep, and so do links and bold or slanted words; a mark past that is shown as
  it is written. Long runs of marks that are never closed are read at once.

## 0.395.0 (2026-12-27)

- Code reads right where it was coloured as the start of a text: a number such as 100'000 in C and C++, and a lifetime or
  a loop's name such as 'a in Rust. A number with its kind after it, such as 1u8, is now coloured as one number.

## 0.394.0 (2026-12-27)

- In Grid iron, where the keyboard is now shows in grey at every drawing level, dark and light: the frame round a table's
  cell, the row the arrows are on, and the lit line in the offers of a message box, help while writing code, a search's
  filters, the emoji and a calendar's day. Orange is left for what somebody chose, such as a ticked row. The other looks
  are as they were.

## 0.393.0 (2026-12-27)

- A line dragged in a side panel lands where it is aimed. It went wrong where only the lines scroll under a head that stays,
  and, scrolled or not, among lines of different heights (small lines, lines of two rows, group headings): the mark and the
  landing were on another line than the one pointed at.
- The mark and the landing follow when the panel is scrolled while a line is held.
- Over or under a scrolled panel, a held line goes by the nearest line in sight, never one scrolled out of sight.
- The box for putting columns in order, and the lines of a table's sorts, land right when they are scrolled.

## 0.392.0 (2026-12-27)

- In DiffView, pressing either number of an unchanged line opens the same comment box in both layouts (moonglass-370).

## 0.391.0 (2026-12-27)

- DiffView keeps unsent comments and replies on both lines when switching between One column and Side by side.
  Each .mg-diff-under now sits in its own .mg-diff-thread beside the row (moonglass-368).

## 0.390.0 (2026-12-27)

- The update guide skips scroll bars already shipped in 0.342.0, checks late notes and covers pressed lines and folded panels (moonglass-369).
- The starter remembers panel sizes and closed panels. Use Reset the layout in the command palette to start over.
  The demo keeps saved Orders views in this browser between visits (moonglass-367).

## 0.389.0 (2026-12-27)

SearchButton shows the first current key for All commands and leaves it out when unbound. The demo uses TopBar's
optional `foldPlayback` to put away the figures and brand and let playback fold in a narrow window (moonglass-366).

## 0.388.0 (2026-12-27)

- In a narrow window, opening a view shows its panel over the middle with the keyboard inside, even on first use. A toggle shows a hidden tab and closes it on the next press. Going to an address opens a folded panel too, and a reload leaves it folded (moonglass-365).

## 0.387.0 (2026-12-27)

- `DiagramView` accepts `actions` to choose which buttons appear below a drawing. Without Open, the drawing itself opens by Enter or Space (moonglass-364).

## 0.386.0 (2026-12-27)

- After a press slips outside a list, Enter and the arrows use the line where it began. Typing in a table edits the pressed cell. A slipped press leaves a comment closed and a delivery unopened (moonglass-362).

## 0.385.0 (2026-12-27)

`DiagramView` can wrap long box labels onto two lines in narrow columns and open centred on a named node.
Both options are off by default.

## 0.384.0 (2026-12-27)

- The update command checks generated apps with their bench types from each version. Both summaries show how many places each set of choices covers (moonglass-361).

## 0.383.0 (2026-12-27)

- With `hollow: true`, diagram nodes have a dashed outline and no fill. Give `hollow` words such as `'nobody in it'` to have the diagram read those roles together under that description.

## 0.382.0 (2026-12-27)

- The app update guide covers the record, review and checks from 0.342.0, including shortcut conflicts and filters closed with Esc.
- Inspector dates with times read in words at rest, retaining the written day and zone. Plain days can opt in with `dayAs: 'words'`.

## 0.381.0 (2026-12-27)

- Galleries and lists can show choices, labels, people and linked rows as tags with
  `layoutLook.card.fields: 'tags'`. Gallery cards grow to fit their contents (moonglass-313).

## 0.380.0 (2026-12-27)

- A table's filter takes several choices, words such as This week and exact dates. What is typed applies after a pause or on
  leaving. A press on any rule's chip opens it. `sortsMany` on `TableViews` offers several sorts in order (moonglass-306).

## 0.379.1 (2026-12-27)

- A diagram made smaller to fit its column is drawn at that size, and no longer drawn whole and then shrunk, so that its
  words, boxes and arrows always keep together (moonglass-354).

## 0.379.0 (2026-12-27)

- `DiffView` can show a thread under a line and let readers choose a line by number or with the keyboard.
  `Replies` can dismiss a new post with Escape (moonglass-236).
- Switching such a comparison between one column and side by side keeps the comment or the chosen line in sight.

## 0.377.0 (2026-12-27)

- Details can edit tags and switches. Calendars add year buttons, Today and Clear, keep the time when a day changes,
  and omit Clear for a required day (moonglass-309).

## 0.376.0 (2026-12-27)

- Group headings can fold rows, show choice tags and stay in sight while scrolling sideways. Checked rows and totals still cover the full view.

## 0.375.1 (2026-12-27)

- Boards, channels, logs, code pages and session lists keep only the rows near the reader in the document
  even when their box has no height. They scroll within 80% of the window in that case (moonglass-353).
- Choosing a card taller than its column no longer hangs the page. Scroll within the card to read it to the end.

## 0.375.0 (2026-12-26)

- Transport buttons and commands and the Simulation template use an app's `stepWord`, such as "minute".
  A toast's `tip` gives its full wording on hover, on focus and to screen readers (moonglass-352).

## 0.374.0 (2026-12-26)

- Tables and saved views can offer numbered pages. Each group turns independently. Alt+Shift+Page Down and Alt+Shift+Page Up turn pages while Alt+Page Down and Alt+Page Up still switch tabs.

## 0.373.0 (2026-12-26)

- MessageList can open at the first unread message, show the opening count, lead to the next unread message below and report messages read in view.

## 0.372.0 (2026-12-26)

- The update command sends its whole report through a pipe, even to a slow reader, in plain text and JSON (moonglass-351).
- InboxLines accepts several entries, app wording for empty lists, a way to results in another tab and a folded group with its own actions. Search opens matching groups temporarily. A disabled read-all button explains why.

## 0.370.0 (2026-12-26)

- Search filters can be removed from their chips. Both searches wait for answers before saying nothing was found.
  Apps can offer kinds, a count, a line above results and a footer. Quoted filter values can include spaces.

## 0.369.0 (2026-12-26)

- The shortcuts sheet shows each command under every context where it has keys, with just those keys.
  The heading for commands without keys follows the current palette bindings. Apps can show separate caps,
  add local shortcuts and a footer, put contexts first and hide unbound commands. The three shared looks
  give the sheet a single column with more space between names and keys. Esc while text is being composed
  leaves the sheet open.

## 0.368.0 (2026-12-26)

- **Command palette** (moonglass-303). Apps can show and search command IDs, draw shortcuts with
  `KeyChoices` and add a footer with the run and close keys. While text is being composed, Enter, Esc
  and the arrows now belong to the text in every app, and the palette stays open.

## 0.367.0 (2026-12-26)

- **Playback** (moonglass-345). In narrow panels the timeline keeps at least 80 px. The whole length gives way first, then the speeds fold into a button and finally the current place hides.

## 0.366.3 (2026-12-26)

- **Reset the layout** (moonglass-350). A replacement layout forgets earlier edge pulls so the middle keeps its
  room in a narrow window. The update notes cover kept and framed layouts, image fitting and Composer sizing.
  After writing changes the updater says when to move the app’s copy or pin.

## 0.366.2 (2026-12-26)

- **Keyboard shortcuts** (moonglass-349). Every app has the `not-typing` context. Ctrl+, can switch from Help to Settings again, and F1 can switch back from a button.

## 0.366.1 (2026-12-26)

- **Resize a side peek** by dragging its edge or using the arrow keys (moonglass-293). The chosen width applies to every
  tab until a double press resets it. View tabs brighten their words alone on hover. A side inbox can show `tabs` above search.
- The settings cog has eight teeth around an open centre.
- A side peek’s edge uses the resize pointer on hover and drag, with a thin line in the look’s focus ink for keyboard use.
- `InboxLines` follows the app’s `shows` key immediately, even under the pointer. Outline folds show a hand, leaves keep the ordinary pointer.
- `TagBox` colours words by name, with the same tones as pills. People stay plain.
- A board cancels an unfinished drag when the button is no longer held. A later click cannot drop the card.
- The rail’s single bar glides along the edge to the chosen view. It moves instantly with calm motion or at the flat tier.
- A folded or put-away panel leaves its rail button unpressed until shown. A table cell gets its mark on keyboard use.
- Replies offer names alongside emoji. TableViews can report all shown widths to the app with `onWidths`.
- The picture viewer zooms by its buttons and Ctrl+wheel. A large picture scrolls all the way to its corner.

## 0.366.0 (2026-12-26)

- **Composer** (moonglass-347). A draft fits again when the field changes width, the type changes or a hidden
  field comes into sight. Glass keeps the requested number of lines at larger sizes. The message list stops
  watching rows that leave the screen as the field grows.

## 0.365.0 (2026-12-26)

- **Function keys** (moonglass-346). F1 through F24, also with Shift, reach the keymap from text boxes.
  F1 opens help while writing. F6 moves through boxes in either direction. Both leave other modals alone.

## 0.364.0 (2026-12-26)

- **Dock** (moonglass-344). A window opened narrow gives the middle the same room as one narrowed later.
  The first fit uses that room, so panels are drawn once the dock has a width: not in the same moment as render,
  and not while the dock is out of sight. The image editor fits its picture again as its canvas changes size, by the
  window or by a panel beside it, until somebody zooms or pans.
  Moving an edge can lower that minimum for its row until the edge moves again or the window closes.
- **Layouts** keep folded panels, hidden tab strips and page backgrounds when read back.

## 0.363.0 (2026-12-26)

- Warn about uses of a feature through its last day and count them afterwards. `scripts/tryapps.mjs` types several apps and reports changes in faults, warnings and places left (moonglass-325).

## 0.362.0 (2026-12-26)

- **Board** (moonglass-343). The keyboard follows a card the app moves between columns, even after a finger
  scrolls a column, on read-only and editable boards.

## 0.361.0 (2026-12-26)

- **Apply moves and renames** (moonglass-324). `node scripts/update.mjs <app> --write` checks the changes together
  before replacing files, shows each change and lists what still needs a person. Without the flag it only looks.

## 0.360.0 (2026-12-26)

- **Green words** (moonglass-341). In light Moon, Calm, Grid iron, Tokyo Midnight, Neutral and System, added lines, good badges and marks share a darker green.

## 0.359.0 (2026-12-26)

- **A panel that stays** (moonglass-337, decision 0213). A view or template panel with `stays: true` keeps its title and
  stays open and unfolded. Its panel key goes to it.
- **Commands an app has a use for** (moonglass-337). The palette, the shortcuts and the template menus list a command where the
  app has what it needs, and a menu draws no spare line. Keys and calls by id work as before. Opening or toggling a view
  that is folded away unfolds its group.

## 0.358.0 (2026-12-26)

- **Comparison names** (moonglass-340). In one column, − and + label the older and newer texts above the rows. Both layouts describe the two names to screen readers.

## 0.356.0 (2026-12-26)

- **Read-only boards** (moonglass-333). Set `readOnly` to let only the source move cards. A sentence explains
  a move key through `onRefused`. A read-only source can omit `move`.

## 0.355.0 (2026-12-26)

- **Template frame** (moonglass-336). The menus, options, chips and notice follow the text size. Search commands
  gives up its keys and then its words as space runs out. Where the menu names cannot fit, Menu holds them all.

## 0.354.0 (2026-12-26)

- **Outline tags** (moonglass-335). In narrow panels a tag gives way to the name. Point at a line or reach it
  with the keyboard to read both in full when either is cut short.

## 0.353.0 (2026-12-26)

- **Long lines in a difference wrap** (moonglass-334). `DiffView` keeps both sides level and shows the changed
  words in either layout. The arrows, n, p and F7 bring the first marked word into sight.
  Set `long="scroll"` to keep code on one line. Both columns scroll together with their numbers fixed.

## 0.352.0 (2026-12-26)

- **Comments in Markdown** (moonglass-332). A block comment ends on the line with its closing mark, even across
  blank lines. Markdown on the next line reads normally. `Prose` shows comments as text unless given `hideComments`.
  `MarkdownEditor` takes it through `prose` and ticks only tasks that the reader sees.

## 0.351.0 (2026-12-26)

- **Words on a diagram's arrow stand at its middle again** (moonglass-326). Since 0.347.0 the words of an arrow that passes a layer
  were always moved to the stretch before it, and crowded where arrows part. They stay at their arrow's middle, a bend too, wherever
  no box, no other words, no arrowhead and no other arrow's line is met there. Words that do meet something move along their own
  arrow to the nearest place that is clear, well apart from other words where there is room. Fewer diagrams are wider for their words.
- **Diagram margins** (moonglass-331). `layDiagram` leaves no empty room before a diagram's first box, above it or to its left,
  and gives links that bow past the boxes the room they need.

## 0.350.0 (2026-12-26)

- **Notes for apps** (moonglass-329). The update check now points out changes to focus order, light and dark across
  windows, column widths and the operators offered for each kind of column. The note on `mg-written-body` distinguishes
  the styles that went away from the wrapper that remains.

## 0.349.0 (2026-12-26)

- **WebGPU adapter details** (moonglass-317). `gpuAdapterInfo()` reads the graphics card, fallback flag and limits
  without opening a device or canvas. `gpuAdapterGrid(answer)` gives `PropertyView` those facts or the reason for a miss.

## 0.348.0 (2026-12-26)

- **Two writers in plain text** (moonglass-323). In `TextBox`, a title, a details field of several lines,
  an option’s About, a list or inbox search and a filter’s value, the caret and selection follow the words
  when the app changes them. Updates wait for composition to finish. Echoing a writer’s own words keeps Undo.

## 0.347.0 (2026-12-26)

- **Two writers in code and Markdown** (moonglass-320). When an app sends changed text to `CodeView` or
  `MarkdownEditor`, the caret and selection follow the surrounding words and the box keeps its scroll position.
  An insertion at the caret stays after it. Outside changes wait for input composition to finish and clear the
  browser's undo history so Undo cannot remove another writer's words. Receiving your own typing back keeps undo.
- **Words on a diagram's arrow can be read** (moonglass-326). `DiagramView` leaves room between two layers for the longest
  words on an arrow there, so no box, no other words and no arrowhead lies under them. A diagram laid across with long words is
  wider by this, and may be drawn smaller or scroll. One with no words on its arrows is laid out as it was, to the pixel.
- **Code and diagrams say where they are cut** (moonglass-322). A line of `CodeView` longer than its box, and a diagram wider than
  its column, fade at the edge they go on past, as a row of tabs does. The line numbers never fade, nor do words that are chosen or
  found by a search, nor the line the caret is in.
- **A duration whose unit was deleted is asked about** (moonglass-327). A cell or filter opened on `2.4s` and left as `2.4` is
  not saved as 2.4 milliseconds: "2.4 what? Write 2.4s or 2.4ms." A bare number is taken as before where the cell showed the
  column's own unit, and where a person starts the cell by typing.

## 0.346.0 (2026-12-26)

- **Upgrade notes for apps** (moonglass-250 and moonglass-257). Run `node scripts/update.mjs <app>` to see
  changes since the commit in `checked-with.toml`, including apps importing a sibling moon glass. The command
  leaves both trees alone. See [the notes](updates/README.md) for recording decisions and running the checks.

## 0.345.0 (2026-12-26)

- **One Tab stop for a board** (moonglass-188). Tab and Shift+Tab leave FrameCanvas. Shift+Page Down and Shift+Page Up choose
  pages in order. Enter chooses the nearest page or enters the chosen page. Esc returns to the board. The board
  describes its shortcuts and announces the chosen page's name and position. Design now uses FrameCanvas.
  `onView` is told where the view stands and how to set its zoom, too, so it is told as the board is panned and not only zoomed.

## 0.344.0 (2026-12-26)

- **Duration columns** (moonglass-231 and moonglass-315). A field with `kind: "duration"` shows compact lengths and
  accepts entries like `2m 30s`, `1.5h` and `02:30`. Set `unit` to `ms` (default), `s` or `min` for stored values and
  bare numbers. Sorting, filters and totals use the original values. Filters and colour rules read the same lengths.
  Groups combine matching displays under the same heading. Esc cancels a filter edit and returns to its chip.
  Reopening a cell or filter preserves its precision. Equality is exact. A value of 172,900 ms displays as
  `2m 53s` but does not match `is 2m 53s` (173,000 ms). Non-finite durations appear blank, sort last and
  contribute to no total. NaN also sorts last in number columns.

## 0.343.0 (2026-12-26)

- **A stage of moving shapes, from plain data** (moonglass-283, decision 0212). `SceneView`, and a simulation's stage of the kind
  `scene`, take a list of marks (circles, boxes, icons, words, links, dots along them), each with a key. A mark whose place
  changes glides there; with reduced motion or at the flat tier it is there at once. A still stage asks for no frame. Three
  [scenes](examples/simulation/scenes.ts) show it. `node test/scenes.mjs`.
- **A simulation fills its room** (moonglass-287). A page in a `FramedPlayer` that is one picture has the whole of the frame, in its
  place and full screen, its scores and buttons lying over it, and the bar at its foot hiding after three quiet seconds of play. Tab
  brings the bar back. F8 goes to the page as it was made and back, as H does on the player's own controls; H in the page stays the
  page's. A page of words, or one that fills its window already, is as it was. A `simControls` entry of the kind `press` is a button
  beside the bar.
- **Line numbers stay clear of the code** (moonglass-316). In `CodeView`, in a box or filling its page, read only or edited, a long line
  scrolled sideways is cut off at the edge of its numbers: its letters, what is marked, the caret and the underline of a mistake.

## 0.342.0 (2026-12-26)

- **Scroll bars belong to the look** (moonglass-271). Every scroller of the kit's and of an app's has a thin line in the look's
  grey, with no track and no arrows, in a lane 12 px wide. `--mg-scroll-show` says when it is seen: 2 always, 1 as its box is
  pointed at, 0 never; its width, colours and radius are variables too. Forced colours are left to the system.
  `mg-quiet-scroll` and `mg-quiet-scrolls` are as they were. `node test/scrollbars.mjs`.
- **Every other row of a table is a little lighter** (moonglass-280), in `TableView` and `FigureTable`, by the token
  `table-stripe`; zero keeps rows plain. A row chosen, pointed at or coloured by a rule stands out as before, and a cell a rule colours has its
  own colour alone.
- **Any simulation in a frame can be played** (moonglass-285). A page handed to `FramedPlayer` as HTML has its own clock held
  from outside it, so one that knows nothing of the kit is paused, stepped, slowed and begun again; one that names what can be
  changed in it (`simControls`) has its controls drawn beside it. `node test/simclock.mjs`.

## 0.341.0 (2026-12-24)

- **Rows a finger can press.** Where the pointer is a finger, an outline's line and a menu's item are at least 44 px tall
  (decision 0211); a mouse sees them as before.
- **A template's frame is as tall as what the browser shows** (`100dvh`), so a phone's own bars no longer hide its foot.

## 0.340.0 (2026-12-24)

- **A part of the page whose scrollers all keep quiet.** `mg-quiet-scrolls` on a part (an index, a conversation) keeps the bar
  of every scroller in it out of sight at rest, the kit's own lists among them, as `mg-quiet-scroll` does for the one it is on.

## 0.339.0 (2026-12-24)

- **An outline's folds move** (decision 0207). `Outline`'s `foldMotion`: as a branch shuts its lines shrink to nothing
  first, and as it opens they grow from nothing, the lines below moving with them, in the motion tokens' durations; at once
  with calm motion or at the flat tier. Off by default.
- **A name cut short is said whole.** An outline's line whose name ends in three dots says the whole of it in the kit's tip as
  it is pointed at or reached by the keys; one that fits says none. A line's note for a screen reader is held at its corner,
  so a long name makes nothing to scroll to sideways.
- **A line stands for what it opens.** A node's `opens` names what the line opens where that is not itself (a folder that is
  one lesson); where `current` names that thing, the line that opens it is the current one (`lineOpening`).
- **The dock's tabs as a browser's** (decision 0208). The token `tab-look: browser`: the row a band darker than the page,
  the chosen tab cut out of it with rounded top corners and shoulders, of a piece with the page, what is behind showing
  through; the cut drawn by the gliding mark, so it follows it with nothing told. A tab pointed at lights its words, with no
  ground. `--mg-tab-band` and `--mg-radius-tab` say its colour and radius.
- **`AgentLine`** (decision 0209): the agent over a composer, a dot lit while it listens and breathing while it works, its
  name and its model as pickers, "working…" at the left; fed with plain values (`name`, `state`, `model`, `models`,
  `agents`) and told each choice (`onModel`, `onSwitch`, `onDisconnect`); the app's keys open its pickers through
  `onOpener`.
- **Code's room below** (decision 0210). `CodeView`'s `roomBelow={n}`: n empty, numbered lines under the last, real lines
  the caret reaches by a press and the arrows, kept out of the text told back; a line written there is the text's with the
  empty lines over it, the room whole again under it in the same change (`withRoom`, `outOfRoom`).
- **A scroller's bar out of sight at rest** (`src/styles/quietscroll.css`). `mg-quiet-scroll` on what scrolls: no bar at rest, a thin line while the
  pointer is over it, wider as it is held; in the look's own grey, with the browser's own arrows never drawn.
- The demo's Study shows the four, checked by `node test/study.mjs`.

## 0.338.0 (2026-12-23)

The approved cards of 2026-12-23, from the line that was next. Their own notes for an app are in `updates/0.338.0.json`.

- **Tables** (moonglass-218, 219, 223, 224, 225, 226, 234, 237, 238, 243, 247, 248). A colour rule paints a whole row or only
  its cell (`on: 'cell'`). Each view keeps its own column widths (`View.widths`). Filter and Sort begin with the column, from a
  list to type in, and a filter offers only the ways its column can be held (`waysOf`, `Field.ways`). Each kind of new view
  says what it is under its name. `editing.addRow()` opens an empty row from an app's own button. The row open beside its
  table stands on grey (`openRow`), and a day in it has a calendar. Every condition that hides rows is a chip over the table,
  an app's own too (`own`). A view only its maker sees has a lock. A table that follows its end stays there as a box under it
  is written in. `tickAs: 'switch'` draws a checkbox field as switches. A list's columns give way in less room, to each
  field's `least`.
- **Details** (moonglass-244, 245, 254, 255). `kind: 'lines'` is a text of many lines among a thing's details; a part that
  says `headed` has its heading, in grid iron as the classic team panel draws it. A list's fields may say a `compact` width,
  and the Agents list keeps Permissions where the classic client has it at 704 px.
- **Fields and tags** (moonglass-228, 230, 235). A field's `label` and `hint` take more than plain words. `TagBox` and
  `PillBox` tell what is typed and not yet added (`onTyped`). `CardTag` is a tag of a number, a title and where it stands.
- **Choosing a way** (moonglass-246). `PickLines`: two or three ways to go on, each told before it is picked.
- **Looks** (moonglass-221, 232, 233, 242, 249, 281). A switch that is off can be seen in every light look. What removes but
  may not be pressed is faint. Red words are in the look's own `--mg-error`. The button that deletes for good is red with
  white words (`mg-button danger filled`, decision 0197). A name that opens its thing is underlined as it is pointed at, with
  nothing behind it (decision 0198, `src/styles/names.css`), a board card's title among them. Tabs and a tree's lines show
  the hand as they are pointed at.
- **Side panels and pages** (moonglass-217, 222, 270, 275). A thing with a `picture` is a tile in an outline. An app may fold
  a page's contents (`folded`, `onFolded`). A panel closed and opened again stands where it stood, its group and split with
  it, and a kept layout remembers the tab shown before. `mountTemplate`'s `panelMenu` names the menu of panels and what
  stands in it; the next look tier is in View.
- **Messages and composing** (moonglass-191, 273, 288). `MessageList`'s `over` is a line of the app's over a message's words.
  The Markdown editor's tools fold under More in a narrow panel. A file attached to a composer stands inside its chip.
- **Tips** (moonglass-241, 282). An open tip says what its thing says now. An embedded page's name is no tip all over it.
- **Code** (moonglass-267, 269, 289). `asm` in its own colours, and hashes inside shell words kept out of comments. A mistake
  in code on a page is underlined under its own letters. `CodeView` takes an app's own language (`language`), and Prose its
  colours in named fences.
- **Figures** (moonglass-284). Plot, Chart, Sparkline and StatTile glide between readings; a graph fades its nodes and shows
  flow along its links.
- **Apps** (moonglass-276, 277, 279). `SessionList` lists sessions beside a chat. What is kept (`keptStore()`) is shared by
  every window an app is open in. `panel.mjs play` runs an app's play-throughs side by side, none waiting for ever.
- **Smaller mends** (moonglass-251, 263, 266, 286, 179). The demo's lanes searched for nothing are empty, not loading. Enter on
  a layer's visibility button in the image editor turns it on or off. A timeline's zoom writes a hundred elements a frame. A
  slider is named by its label. The check of mentions reads a page and a card in a message and a card in a field.
- **The second and third rounds' mends** of cards already landed (moonglass-201, 205, 214, 216): the keyboard after Try
  again and in a popover opened again, no words marked by Shift between rows, a list at its end kept there as a box under it
  is written in, older messages coming above leaving the keyboard where it was.
- **Decision 0197 is the button that deletes for good**, and 0198 a name that opens its thing, as next numbered them.
  Several lines of an outline chosen at once, 0197 in 0.271.0, is decision 0203.

## 0.274.0 (2026-12-23)

- **A host plays a run of the contract as the person does.** The protocol of a simulation in a frame (`core/simbridge.ts`)
  has three more requests: `back` (one step back, where the model can), `seed` (the run begun again with that seed) and
  `set` (a parameter, by `name` and `to`). The state said beside them carries `run`, a run of the contract: its step,
  length, seed, parameters with their values, and its measures now. The Simulation template says it and does each where a
  host's `word` is given; `simStateHeard` reads it with its fields checked, and `playedModel` has a step back while the page
  plays a run. A page that says no `run` is played as before.

## 0.273.0 (2026-12-23)

- **The appearance switch says Theme.** Its commands are named `Theme: dark`, `Theme: light` and `Theme: follow the system`
  (and an app's own words so: `Theme: automatic`), and the one that goes round them `Theme: dark, light or following the
  system, the next`. Their ids are as they were, so a key bound to one still is.

## 0.272.0 (2026-12-23)

- **What a search found in an outline is marked.** While the search box of an outline's `head` narrows its lines, the words
  typed are marked in each name on the third grey, as a board marks a card's words (`foundIn` in `src/core/tree.ts`); an app
  gives the mark a ground of its own with `--mg-outline-found`.
- **A head with no title.** An outline's `head.title` may be left out where a panel's tab names it already: its tools then
  stand at the search box's right, in one row.

## 0.271.0 (2026-12-22)

- **Several lines of an outline chosen at once** (decision 0197). With `several`, Ctrl or Cmd and a press adds or takes away a
  line, Shift and a press chooses the lines between, Shift and the arrows grow or shrink the choice, Ctrl+Space toggles the line
  with the keyboard, Ctrl+A chooses every line and Esc lets them go. The lines chosen stand on the look's second grey and move
  together by a drag, its ghost counting them ("3 lessons" with `called`), or by Alt and the arrows. The source's new
  `moveSeveral` is asked once; `onChosen` tells the app the choice, and `several.menu` is a chosen line's menu for them all.
  Nothing changes for an outline that does not ask. The rules are `src/core/outlinechoice.ts`; the demo's Lessons shows it.

## 0.270.0 (2026-12-22)

- **Tables in prose** (moonglass-215). A table in a page, a comment, a message or a card's details has 24 px over and under it
  (`--mg-table-room`). Its Chart button stands in that room over the table's right end, and the room is kept whether or not
  the button shows. The class `mg-written-body` is gone: style `.mg-written`.
- **Typing stays where you moved the keyboard** (moonglass-182). A picker, menu, list or editor waiting a frame to take the
  keyboard leaves it with you if you clicked or tabbed elsewhere meanwhile. Every place uses `focusLater`, which gains `over`,
  `then` and `openedStop`; a drawer falls back to its panel only when nothing inside it has the keyboard.
- **Escape closes a newly opened file** (moonglass-240). The viewer takes the keyboard before its first paint, so an immediate
  Escape leaves the card underneath open.
- **Tables of figures fit narrow panels** (moonglass-229). Headings and words wrap while figures stay whole and aligned. Where
  the columns still need more room, the table scrolls and fades at the edges with more to see.
- **File viewer actions** (moonglass-239). `Viewer.acts` puts an app's buttons beside Save and Close; where they do not fit,
  More actions opens them as a menu. The plain viewer keeps its existing action line.
- **Centred signs** (moonglass-260). Buttons holding only a sign have it in their middle across the kit, the demo and the
  templates, their sizes kept. `test/signs.mjs` measures them.
- **Checks only** (moonglass-252, 258, 261, 262). `try/`, a local page to try waiting cards with today's build beside the next;
  `test/layout-upgrade.mjs`, layouts saved with 0.202.0 reopened in each template; `test/templatekeys.mjs`, the templates'
  keyboard compared with 0.202.0.

## 0.269.0 (2026-12-20)

- **Board** (moonglass-205). Click a card title or press Enter to open it. Drag elsewhere to move it. Mark a custom title with `data-card-title`. Choosing a card keeps the tools in sight. A quick press no longer leaves a card or outline row following the pointer.
- **Messages** (moonglass-202). Message actions and the reaction picker stay beside the message. Empty action rows no longer take up space.
- **List states** (moonglass-214). Lists distinguish loading, empty and failed reads. Report when an empty source has finished reading with `stands`.
- **Row selection** (moonglass-213). Tick individual rows or select all from the header.
- **Initial selection** (moonglass-208). Tables start without a highlighted row and opened cards lose the extra mark.
- **Composer** (moonglass-203). Emoji names, groups, hints and toolbar spacing match the classic client. All twenty previously omitted emoji remain available.
- **Panel outlines** (moonglass-204). Boxed plus and minus signs fold sections. Open buttons use a single background.
- **Tables** (moonglass-209). Updated cell formatting, column headings and menus for grids and lists.
- **Writing boxes** (moonglass-210). Card, comment and reply editors follow the classic client.
- **Reading at the end** (moonglass-216). Messages and logs stay at the bottom when their panel shrinks.
- **Spell check** (moonglass-220). Browser spelling marks are off by default. Apps can opt in.
- **Inbox** (moonglass-211). Bookmark and dismiss actions sit beside each line. A tooltip gives the full details.
- **Board and page details** (moonglass-212). Updated board controls, tabs, form and page styling.

## 0.268.0 (2026-12-18)

- **A discussion's boxes offer emoji and take a file** (moonglass-198), as Mythwright's page discussion: `Replies emoji` puts a
  button that opens the picker in each box, and `:` with two letters of a name offers emoji as a channel's composer does;
  `Replies onFile` is handed each file chosen, pasted or dropped, and answers the words to write in for it (Mythwright's
  `attachment:<id>`) or a sentence refusing it. Without them the boxes are as they were. The box is `src/preact/replybox.tsx`,
  its rules `putWords`, `fileAnswer` and `fileFailed` in `core/replies.ts`. The demo's Discussion has both.
  `test/replyfiles.test.ts`, and `test/discussion.mjs` with the shot `reply-box`.
- An `EmojiPicker` has the keyboard from the moment it opens: letters typed in its first frame went into the box under it.

## 0.267.0 (2026-12-18)

- **The side panel, the rail and faces closer to the classic client** (moonglass-200). In Mythwright's looks: a strong line of an
  outline (a project's name) dim at rest, a line pointed at on the second grey, its ground and the shown line's beginning at
  their branch, and the dot on a rail's place grey, the count as it was. For an app to say: `rail-gap` (6; 0 puts the places
  36 px apart), `outline-tool-icon` (15) and `outline-tool-gap` (2) as tokens, a `RailButton`'s `face`, round, 26 px on a
  raised ground, and `AvatarStack coloured={false}` for people in grey. Other looks are as they were. A ground begun at a
  branch is round at all four corners, and the line the keyboard would come back to is as quiet at rest as the others. Where
  a project is a line among its things and not a heading over its channels, a panel says `--mg-outline-strong-ink:
  var(--mg-text)` to have its name bright.
  `test/sidepanel.test.ts`, and `test/grounds.mjs`, `test/frame.mjs`, `test/outlines.mjs`, `test/paneloutlines.mjs` and
  `test/faces.mjs`.

## 0.266.0 (2026-12-18)

- **Rows chosen in a table are kept by which rows they are** (moonglass-207), not by their places: a row added or removed
  meanwhile moved the choice onto the rows beside it, and an action was then done to the wrong ones. Given a `rowKey`,
  `TableViews`, `TableView`, `Cards` and `BulkBar` find the rows chosen wherever they stand now, let go one that is gone, and
  never guess at one not come yet. **An app that gives no `rowKey` has its choice let go** as rows come or go: give it one.
- The bar counts in the app's word (`called={['order', 'orders']}`, "2 orders chosen") and has an × for Clear.
  `test/picking.test.ts`, and `test/rows.mjs` with the shot `rows-chosen`.

## 0.265.0 (2026-12-18)

- **A dialog opened inside another stands whole in the window** (moonglass-206): it was placed in the outer dialog's box, and
  began above the window's top. It is drawn on the page's body now, over the outer one and its scrim, with the app's
  contexts as before; a style an app scoped to the outer dialog's class no longer reaches it. Esc closes the one on top
  alone, where it closed the outer one first, and a question asked while a dialog is open has its scrim over that dialog. A
  popover finds what holds it by `translate`, `rotate` and `scale` too. `test/dialog.test.ts`, and `test/kit.mjs`.

## 0.263.0 (2026-12-18)

- **Keyboard focus is quieter round what holds it** (moonglass-201): a panel with the keyboard in it keeps its edge as it was,
  in every look, and the glow look lays no accent round it; what has the keyboard shows it itself, as before. A composer's
  field, flush or not, draws no ring and no focus glow: its caret shows it. An app that wants the kit's other focus marks in
  another colour says it once, `--mg-focus-ink`: the ring, both glows and every part that draws a focus mark of its own read
  it. **Grid iron, dark and light, says its dim grey**, so nothing there is drawn in its orange for the keyboard; the other
  looks keep their accent. `--look-focus-ring`, `--look-focus-glow` and `--look-focus-glow-inset` still set each alone.
- What scrolls and fills its room, a page under its head, has a line inside it with the keyboard: a glow round it was cut off
  at all sides but one. It has none where it has the keyboard only because its view was just opened (`focusLater`'s `opened`):
  the line framed the whole page, and nobody had asked where the keyboard is. Shots taken with the keyboard in a panel, a page or a composer, and those of grid iron with it
  anywhere, change. `test/quietfocus.test.ts`, `test/focusglow.mjs` and `test/grounds.mjs`.

## 0.262.0 (2026-12-18)

- **A double chevron to fold a panel, and a slanted pin** (moonglass-199): the glyphs `fold-left` and `fold-right`, for a
  panel folded away to its side and shown again (`fold`, the boxed panel, is as it was), and `pin` drawn slanted, its point
  at the lower left, wherever the kit or an app draws it by its name. The demo's Workspace and Tools fold by the
  chevrons, so the shots with either mark in them change. `test/glyphs.test.ts`.

## 0.261.0 (2026-12-18)

- **The gear is a gear.** The `gear` icon was a circle with eight rays and read as a sun, so a settings button looked
  like a switch between dark and light. It is now a cog with teeth round a hole, on the same grid of twenty-four. Every
  shot that shows a gear changes with it.

## 0.260.0 (2026-12-18)

- **An icon button that is on** (moonglass-197), as Mythwright's Follow: `IconButton on`, its drawing filled and its words in
  the text's ink with no ground laid, said to be pressed. `pressed`, a ground while what it opens is open, is as it was. The
  demo's Inspections follow with it, so the shot `head-compact` shows the bell filled. `test/iconon.test.ts`, and
  `test/heads.mjs`.

## 0.259.0 (2026-12-18)

- **The line shown in an outline is filled** (moonglass-196) where the app asks (`currentFill`), as Mythwright fills it: the
  look's third grey whether or not the keyboard is in the outline, the words at the others' weight, told from the line
  pointed at and the one with the keyboard. `test/outlinefill.test.ts`, and `test/paneloutlines.mjs` with the shot
  `outline-shown`.

## 0.258.0 (2026-12-18)

- **An outline's section says what it is for under its head** (moonglass-195), as Mythwright's Docs do: `underOf` gives the
  app's words, read out with the head, put away as the section is folded and there where it has nothing in it yet. An act in
  plain words at the head's right is `endOf` with a `ghost small` button, as it was. The demo's Panel outlines,
  `test/paneloutlines.mjs` with the shot `outline-words`.

## 0.257.0 (2026-12-18)

- **Somebody as a box in a list of members** (moonglass-194), as Mythwright draws a channel's: `PanelLine look="member-box"`,
  with the name in the ink of its `kind`, `what` it is at the right, `stands` a dot for how it stands and `said` a line for each
  thing in a list. `onOpen` has the whole box pressed, an `action` in it still its own button. `look="member"`, a card's
  members, is as it was. `test/memberline.test.ts`, and `test/faces.mjs` with the shot `member-boxes`.

## 0.256.0 (2026-12-18)

- **An agent and a bot told by the ground of their face** (moonglass-193), as Mythwright tells them: `Someone` takes a `kind`
  (`person`, `agent`, `bot`), drawn by `Avatar`, `AvatarStack` and a menu's `face`, and said after the name for whoever cannot
  see it. A `Message` and a `Reply` take it as `faceKind`. Nothing changes where no kind is said.
- A message's face and its letters are `--mg-message-face` (28 px) and `--mg-message-letters` (11 px), an app's or a look's to
  say. The demo's Faces, `test/faces.mjs` with the shot `face-kinds`.

## 0.255.0 (2026-12-18)

- **The image editor template: a double click on an Adjustments slider puts it back** (moonglass-190), as its tip says, the
  picture with it and as one step. It stayed where it was: what was kept was the picture as it stood before the double click.
  `test/adjustments.test.ts`, and `test/templates.mjs`.

## 0.254.0 (2026-12-18)

- **A link drawn as a card, and a run of them as a feed** (moonglass-178; decision 0195, proposed), as Mythwright's pages
  draw them: `LinkCard` with a headline, what it says, the site with its icon, the day and a picture, all handed over by the
  app, and `LinkFeed`, a list named Bookmarks, two to a line from 640 px. A card is one real link to a tab of its own:
  `onOpen` is told a plain press or Enter and may take it; every other press is the browser's. The part fetches nothing
  about the page.
- **`Prose linkCards`**: a paragraph that is one link, or links with a line break between each, is drawn as cards where the
  app answers what they say; null leaves a link as it is written. Nothing changes without it.
- `loadableImage` lives in `core/inline.ts`, exported as before. The demo's Link cards; `test/linkcard.test.ts`, and
  `test/linkcards.mjs` with the shots `link-cards` and `link-cards-narrow`.
- `scripts/partpictures.mjs` asked for parts by name looks further down a page for those alone; it said of one below the
  fold that the demo drew it nowhere.

## 0.253.0 (2026-12-18)

- **An editor's own keys are heard with a slider holding the keyboard** (moonglass-186): in an app drawn by `mountTemplate`,
  keys bound in `not-typing` (Enter, Undo, letters) did nothing once a slider, a checkbox or a radio had been used, as if
  text were typed there. A slider keeps the arrows, Home, End and the page keys; a checkbox and a radio Space and Enter.
  One rule says where text is typed, `typesText` in `core/keyboard.ts`, for the keys, the places and the templates.
- **The image editor template: a crop applied is seen at once** (moonglass-186). Enter or Apply gives back the tool in hand
  before Crop (`toolAfterCrop`), the picture fitted as it was cropped and its size said; it went on showing the whole
  picture under the crop's box. A crop undone, done again or taken away is fitted too. The status line and Properties say
  the size of what is kept, not the document's.
- Its sample picture is named `harbour-dusk`, with no other product's kind of file, and so is the example in
  `docs/templates.md`.

## 0.252.0 (2026-12-18)

- **A block's grip is drawn in a margin from 18 px up** (moonglass-187; decision 0194, proposed, superseding one point of
  0160): `BlockHandle` drew none with under 25 px left of the words. Its room before them is 6 px where there is room,
  then what is left over, to none at 18 px; it never lies over the words nor leaves the margin. `handleFit` gives `grip`
  from the grip's own width, and `handleClear` the room before the words. `handleFit` no longer takes the handle's
  measures as a third argument.
- The demo's Tight margin (Open view: Tight margin), and `test/pagewriting.mjs` with the shot `grip-tight`.

## 0.251.0 (2026-12-17)

- **In a details list a property's name stands on its value's first line** (moonglass-183, the owner's word): an
  `Inspector` with `look="details"` lines a name up by its value's first baseline, written or read, of any number of
  lines; it stood at the middle of the whole value. Values and rows stay where they were and as tall.
  `test/detailslist.test.ts`, and `test/records.mjs` with values of one, 4 and 22 lines.

## 0.250.0 (2026-12-17)

- **Layers drawn on the GPU in a `FrameCanvas`'s frames** (moonglass-12, its second part; decision 0193, proposed): a
  `FrameLayer` is a canvas anywhere among a frame's HTML, words over it or under it, drawn by the app's `draw` at the
  size it is seen. `boardLayers` (src/gpu) draws a whole board's with one device, handed in as `layers`, so a board with
  none carries none of it. Only the layers in sight hold a picture; a zoom scales the old ones and draws them again once
  it rests, about 8 ms of them a frame; a still board asks for no frame. WebGPU, else the 2D canvas; WebGL2 is passed
  over until the way 0111 recommends for it is measured.
- The demo's Boards: the product's cloth and a band on each of the two hundred small frames are layers.
  `test/framelayers.mjs` reads their colours from the page on both rungs.

## 0.249.0 (2026-12-17)

- **`FrameCanvas`, an endless board of frames, each the app's own HTML** (moonglass-12, its first part; decision 0192,
  proposed): panned and zoomed by `navigate`; a press chooses a frame (Shift adds), a drag carries what is chosen and a
  handle resizes it, snapped onto the other frames with the guides and gaps of `CanvasMarks`; the arrows, Tab along the
  frames, Esc, F and 0; rulers; only the frames in sight drawn. Every change is told the app (`onChange`) and shown where
  it was put until answered: a sentence refuses it and the frames go back, as does a failure, whatever it carries. A
  frame's own fields and buttons keep their presses. What is moved again before the answer goes on from where it is
  seen. `data-waiting` on its root counts the changes not yet standing.
- `core/frameboard.ts`: the board's rules, pure (`inSight`, `frameAt`, `chosenBy`, `movedBy`, `resizedBy`, `nudged`,
  `changesOf`, `rulerTicks`, `refusalOf`), offered from the index.
- The demo's Boards (Open view: Boards), its four pages laid whole in the room a 1440 by 900 window leaves the board;
  `test/framecanvas.mjs` with the shot `frame-canvas`, pressing only points it has found on the board; the part's picture.

## 0.248.0 (2026-12-17)

- **A `MentionChip` of a page or a card grows stronger as it is pointed at** (moonglass-179): its two greys were the
  wrong way round. It rests on the look's raised grey (`--mg-raised-solid`) and takes the third (`--mg-switch-off`)
  under the pointer, as pages draw it. `test/mentionchip.test.ts` holds it, and `test/mentions.mjs` measures both.

## 0.247.0 (2026-12-17)

- **A tab's close mark pointed at has no ground of its own** (moonglass-181, the owner's word): only the mark grows
  lighter, from the dim or faint ink it rests in to the words' ink, in the dock's tab strip (`.mg-tab-close`) and a
  thing's view tabs (`.mg-viewtab-drop`) alike.
- **The browser's own clear button of every search box is pressed with the hand** (moonglass-181):
  `input[type='search']::-webkit-search-cancel-button` takes `cursor: pointer` in the kit's base styles.
- `test/closemarks.test.ts` holds both.
- **A `TabsBlock` no longer takes the keyboard from a tab's name being written**: it gave a tab the keyboard back a
  frame after a name was kept or left, or a tab moved or removed, by a frame of its own, which could land after the
  next name's box had opened and close it. It goes through `focusLater` (0056). `test/focuslater.test.ts` holds the kit
  to it, naming the parts still to be moved.

## 0.246.0 (2026-12-17)

- **moon glass stands on its own tools** (moonglass-180): preact 11.2.0, three 0.187.0, typescript 7.0.2, esbuild 0.28.2,
  @types/node 24.19.2 and playwright-core 1.65.0 are declared in `package.json` and locked in `package-lock.json`, and
  the build, the gate, the browser checks, the parts list, the template script and the bench read them from
  `./node_modules`, no longer from Mythwright's old client beside this repository. `MOONGLASS_NODE_MODULES` still names
  another folder.
- `scripts/fill-node-modules.mjs <folder>` fills `./node_modules` from the lockfile by copying each package from a folder
  that holds it at the locked version, downloading nothing; `npm ci` does the same where downloading is allowed.
- The starter's build and tsconfig read moon glass's own `node_modules` beside the app.
- `test/ownmodules.test.ts`: nothing but the history reaches the old client's `node_modules`, and the lockfile says what
  `package.json` declares.

## 0.245.0 (2026-12-17)

- **A message's links are drawn as the app says** (gap 310): `MessageList links` hands each message's `Prose` the app's way of
  drawing a link, as `Prose links` takes it, so `@[words](address)` in a channel is the app's card (a `MentionChip` with the
  site's icon and the headline the app has, its `@` taken with it) and a library's link has its mark; null leaves Prose's own.
  The demo's Channel draws such a card from the headline it keeps.

## 0.244.0 (2026-12-17)

- **A tab of a `TabsBlock` is written by the keys alone, and its menu takes the app's own lines** (gap 309): Delete removes the tab
  with the keyboard (Backspace too, a Mac's delete), asking first where it holds words, as the menu's Remove does. Each line of a
  tab's menu says its key: Rename F2, Move left Alt+←, Move right Alt+→, Remove Delete; the tab says them in `aria-keyshortcuts`.
  `edit.lines` puts the app's own lines after the moves and before Remove, as an app's Edit as text showing the block's words
  whole. The demo's Tabs block has that line; its check goes by the keys alone: Tab to +, Shift+F10, Esc, Delete and the line.

## 0.243.0 (2026-12-17)

- **FrameCanvas's settle and WebGL2's large layers, as decision 0111's second review asks** (moonglass-137, items 1 and
  3): `src/core/settling.ts` draws a settle the largest first, as many layers a frame as are guessed to fit in about 8 ms
  and never none, the guess learned from each slice's time; `src/core/pieces.ts` cuts the part of a layer in sight on
  the target's grid (2,048) and packs the pieces into the target one pixel for one, a scissor box each, so a layer
  larger than the target never blurs. Neither is exported yet: `FrameCanvas` (moonglass-12) is their first user.
- canvas-mix's harness: `+budget8` (with `+costN`) settles by time, and `run.mjs` counts what the settles miss apart
  from the steps (`settle missed`), for the measurements item 2 asks on the owner's screen.
- Decision 0111 amended, still proposed: the settle by time, the pieces, and other browsers and systems checked once
  the engine is in.

## 0.242.0 (2026-12-17)

- **A press on a control of any widget role is the control's** (argofab-123): the backdrop's inspector took a press on a
  menu's item over a bubble, so the menu never heard it. What it counts as a control now takes in every WAI-ARIA widget
  role one presses, types into or drags (a menu and its items, options, checkboxes, radios, switches, sliders, a grid's
  cells, a tree's items and their composites), besides HTML's controls and anything focusable. `node test/inspect.mjs`
  presses one of each over a bubble.

## 0.241.0 (2026-12-16)

- **The window puts a file where the person says** (moonglass-156): with `moonglass-window --save ask`, or once the page
  says `askWhereToSave('ask')` (from `moonglass/desktop`) as the person chose in the app, a file the page saves goes to
  Downloads and the system's dialog then asks where it goes, starting there with its name. It is moved there, a dialog
  closed with nothing chosen leaves it in Downloads, and the page says which folder it is in. GTK's dialog on Linux,
  PowerShell's Save As on Windows and AppleScript's on macOS; `downloads` stays the usual.

## 0.240.0 (2026-12-16)

- **The Mythwright look's `page-tabs-room` follows the rim** (moonglass-108): 12 px was measured under a group's rim of 1 px;
  at `dock-rim` 0, where a page runs to the window's top as Mythwright's client does, it is 13, so a table page's view tabs
  stand where they stood in the window. An app that set 13 itself for that may drop it.

## 0.239.0 (2026-12-16)

- **A button is drawn by the kit** (moonglass-157): one with `mg-button` and no `mg-control` has the kit's ground, line
  and corners, by a rule of no weight that anything a part says of its own outweighs, where the browser drew it grey
  with its own rounded corners; one disabled is in the faint ink. `mg-button quiet` is drawn as a ghost button is, bare
  until pointed at, its words in the dim ink. `node test/buttons.mjs` holds every view, the starter and every template to it.

## 0.238.0 (2026-12-16)

- **`FrameMap`**, with `layLevel` and `layAlone` (moonglass-151, decision 0191): a map of frames that hold things, laid out
  with the links between them. The big things first, joined by one arrow each way with a count; each opened where it stood
  into a frame of what it is made of, and so on down; or one opened alone with the others small beside it. The app draws each
  card and frame head; every change grows out of what was there, at once with calm motion. Taken whole from ArgoFab's plan in
  levels, which may now import it from the kit.

## 0.237.0 (2026-12-16)

- **A GPU surface says its colour space** (moonglass-174), so an app can show wide-gamut pictures: `acquire`, `acquireDevice` and
  `gpuSurface`'s `ask` take `colorSpace`, `srgb` (the default, as before), `display-p3`, or `screen` for display-p3 where the screen
  says it shows that gamut (`(color-gamut: p3)`); a canvas configured from a shared device may say its own. Each rung's context is
  set to it (WebGPU's `configure`, WebGL2's `drawingBufferColorSpace`, the 2D canvas's `colorSpace`), and the device's
  `colorSpace` is the one the context says it took. The demo's Effects asks for the screen's.

## 0.236.0 (2026-12-16)

- **A framed page's simulation is heard however late the page listens** (moonglass-176): `FramedPlayer` hears the frame from a
  layout effect, put in before the frame can load, and says hello again at 250 ms, 1 s and 3 s after it loads while nothing has
  answered. A page that says its state once as it loads had said it, and answered the one hello, before an effect run after
  paint was listening on a loaded machine, and was never heard: a suite's `visuals` failed so once. With every listener of
  messages held back 300 ms it failed 2 of 2 before and passes 2 of 2 now.

## 0.235.0 (2026-12-16)

- **`TabsBlock`: a page's tabs as Mythwright's page draws a tabs block** (gap 309): a row of their names over a rule 1 px across the
  block, each tab 32 px tall at 14 px on 23.52 and 500, dim; the one open at 600 in the words' ink, a line of that ink 2 px under it
  (the kit's mark, which glides); one tab's words under the row, and every tab under its name when printed. With `edit` its tabs
  are written where they stand, each change the app's: F2 or a double press writes a name over its tab (Enter keeps it, Esc
  leaves it), a + after the last adds one named as it comes, Alt and an arrow move one and a tab carried lands where its line
  shows, and a right press or the menu key opens Rename, Move left, Move right and Remove. A tab that holds words is asked of
  before it goes, and the last never goes. Names are kept apart by a number (`tabName`). The demo's Tabs block; the shot
  `tabs-block`.

## 0.234.0 (2026-12-16)

- **`Prose links`: a link the app draws** (gap 310): handed each link (where it goes, its title, its words, and whether an `@`
  stands before it) with Prose's own drawing of it, the app answers elements in its place, or null for Prose's own. A link to a
  library is drawn with the library's mark before Prose's link, as Mythwright's `LibraryLink`; one written `@[words](address)`
  is a mention, drawn as the app's `MentionChip` with its `@` taken with it. One that throws as it is drawn is Prose's own.

## 0.233.0 (2026-12-16)

- **Each line under a row is as tall as it measures** (gap 315): `TableView under` measured the first line it drew and gave every
  line under every row that room, so a line of words under one row and a key's line with its Set under another stood over each
  other. Each line is measured as it is drawn, by its row's place and its own; one not drawn yet is taken as the first measured.
  The demo's builder has a line of words under its row, and the shot `row-under` is taken again.

## 0.232.0 (2026-12-16)

- **A figure or a freeze alone on a shared view offers Save for everyone** (gap 308): `drafted` reads a view's `totals` and
  `frozen` with the rest of what it shows, so Total under it or Freeze up to here on a view shared with everybody is the
  reader's draft until saved, as a sort is. The same figures chosen in another order are no change.
- **`TableViews totalNames`**: each figure under a column as the app calls it, beside the figure and in Total under it, the kit's
  words where it names none: `{ filled: 'Filled' }` for Mythwright's `Filled 2` where the kit says `Filled in 2`.
- **A check's shot waits for what is still coming or going** (`src/check/baseline.mjs`): a palette leaving, its scrim fading or a
  tab's mark gliding is let end before the shot, where it was finished at once by it. On a loaded machine such layers had the
  words under them drawn in grey, and the shot `inbox-side` differed by 3093 px twice.

## 0.231.0 (2026-12-16)

- **A settings page's lines keep their height where the list is short of room** (gap 307): System's list (`look: 'page'`) scrolls,
  and each line stays 28.85 px. A line, clipped for its ellipsis, had no least height of its own, so a list longer than its room
  squeezed every line to fit it: 27.8 px in Mythwright's client once its System had a group more, 10 px in a short window. This
  was so since the page look came in (0.107), and no version from 0.165 to 0.230 changed it.

## 0.230.0 (2026-12-16)

- **A button that removes is plain at rest** (decision 0190, gap 306): `mg-button danger` is drawn as any button, its edge and
  words in the error ink only while it is pointed at or holds the keyboard, on no ground of red, as Mythwright's client draws
  Revoke…, Remove and Delete forever. It was tinted red at rest since 0.216. `askSure`'s yes is drawn so; the shot `asked-sure`
  taken again.

## 0.229.0 (2026-12-16)

- **A gallery's groups given by the app** (moonglass-105, M12, gap 235): `layoutLook.card.bandOf(row)` says each row's group
  where the view groups by nothing, as Mythwright's mockups are grouped by the page each is of. The rows are banded in the order
  they are given, drawn with `bands: 'rules'` as before, and no "Grouped by" stands among the view's chips, since the view's own
  group is still unset; a group a person chooses for the view wins. The demo's Mockups is grouped so.

## 0.228.0 (2026-12-16)

- **A linked row's chip as Mythwright's table draws one** (moonglass-106, gap 288): 21 px tall, 7 px in and 4 apart, its title at
  12.5 px on 21 in the words' ink, on the faint ink at 18% with an edge of it at 46%, as its `.tag`; no longer 22 px at 13 and
  underlined on the third grey. The shot `linked-cells` taken again.

## 0.227.0 (2026-12-16)

- **What holds a canvas that draws has a plain ring** with the keyboard on it (decision 0189): 2 px in the accent inside its box,
  and no glow. In the software browser the checks run in, the glow's blur was drawn again with every frame: strokes on an image
  editor's canvas had a p95 of 46 to 63 ms with 3 to 11 late frames each, and a screenshot after them took about 30 s. With no
  glow they had 19 ms, none late and 0.2 s; the plain ring kept the viewport's screenshot at 5 s, not 21 to 25. On a real
  graphics card it made no difference. A canvas that is a picture, drawn once, says `data-still`, and what holds it keeps the glow.
  The shots `graph-chosen` and `starter-1280x760`, each with the keyboard on a canvas, taken again.

## 0.226.0 (2026-12-16)

- **`PlaceMap`**: a map of places (moonglass-165, decision 0188), each a mark where its latitude and longitude are, panned and
  zoomed by the keys and gestures every surface has. The kit fetches nothing: tiles stand under the marks only where the app
  names a picture for each, with whose they are said in the corner; without them, lines of latitude and longitude. A mark
  pointed at says its name, a press or Enter chooses it, and the arrows go from a place to the nearest one that way.

## 0.225.0 (2026-12-16)

- **Printing** (moonglass-165): `printElement` prints one element of the page as it is seen and nothing round it, on A4, A5, A3,
  Letter or Legal, upright or turned, with a margin; a view wider than the paper is made smaller to fit it. Its canvases print
  what they show, and with `look: 'light'` it prints in the look's light colours. `LabelSheet` lays things on sheets several to a
  page, each label at its size in millimetres, seen as the pages it prints as.

## 0.224.0 (2026-12-16)

- **`MarkdownEditor`**: a document written in Markdown and kept (moonglass-165, decision 0187), beside how it reads, in its place,
  or one over the other in a narrow room. The kit's row of tools and their keys put the marks in, a list goes on by Enter and ends
  on an empty item, and each change is one edit for the browser's undo. The words are the app's, told on each change, with how
  keeping them went said at the row's end. A task ticked where it reads is ticked in the words.

## 0.223.0 (2026-12-16)

- **`CurveEditor`**: a curve with points to drag (moonglass-165), as a heating curve of temperature against the hour or a press's
  force along its stroke. Straight, smooth or in steps; each point on its axes' steps and never past the one beside it, drawn as it
  is dragged and told to the app once, as it is let go. A double press adds a point or takes one away, and by the keys each point
  is a stop of Tab, moved by the arrows, with + and Delete. `curveAt` reads the curve anywhere.

## 0.222.0 (2026-12-16)

- **In a narrow window the middle of the dock keeps 360 px** (moonglass-172, decision 0186): the panels beside it give way, and then
  are put away one at a time to a strip of their tabs' marks, each shown over the middle by its mark or as a view in it is opened.
  The layout kept is untouched. `app.tokens.apply({ 'dock-middle': 0 })` leaves the dock as it was.

## 0.221.0 (2026-12-16)

- **A bubble or a petal caught in a gap of the content narrower than itself is let go** (moonglass-173): it had no way out and stood
  over the words for as long as it lived. One that has come no nearer out for 0.4 seconds fades where it is.

## 0.220.0 (2026-12-16)

- **A table's first columns stay while the rest are scrolled sideways** (moonglass-107): a view is frozen up to a column
  (`frozen` in its data, Freeze up to here and Unfreeze in the column's menu), or a `TableView` by how many (`frozen`). As many of
  them stay as leave the rest a third of the room, so a narrow panel still scrolls.
- **The column of numbers stays again** as a table is scrolled sideways: a rule that came with the editing of cells had taken that from it.
- What a table is given is written in `src/preact/tablelook.ts`; the names an app imports are as they were.

## 0.219.0 (2026-12-16)

- **`CellGrid`**: a grid of cells in colours (moonglass-165), each as strong as its value or in the colour of its kind: an hour of a
  week, a day of a year, a block of memory. Names down the side and over it, what the colours stand for under it, the arrows from
  cell to cell with what each says read out. One canvas, drawn only as what it shows or the look changes.

## 0.218.0 (2026-12-15)

Mends to the versions before it.

- **The kit's source names nothing of Node's.** 0.216.0 named `process` where an app that takes the source without Node's types did
  not build. A page outside is typed with every `./check` now (`test/outside/`).
- **Words that a browser draws as `small` keep to the least too**: what a template is, how many of a kind of media there are, a
  figure's unit, an extension's hint, and the letters of the writing tools. Every view and template is gone through for it
  (`test/least.mjs`).
- A `Chart` drawn larger than its measure no longer draws its words larger with it, and one drawn smaller keeps them at the least.
- A low `Plot` has fewer lines up its side, so that its numbers stand clear of one another.
- The video template's preview has no bright line round its picture in a light look.
- `node scripts/shotsheet.mjs` lays every shot that changed beside its baseline, to be looked at before any is accepted.

## 0.217.0 (2026-12-15)

- **A table in somebody's words is seen as a chart by its reader** (moonglass-170, decision 0185): `<Prose charts={keptStore()}>`
  puts a quiet Chart beside each table with a column of numbers, and Table in the same place to go back. Off until an app says it.
- `WrittenTable` puts the same round a table an app draws itself. `numberWritten` reads a cell as a person writes a number:
  `1,202 MiB`, `62.2`, `5 min 28 s`.

## 0.216.0 (2026-12-15)

What three fresh writers of an app missed (moonglass-171).

- **No words are drawn under 12 px, as an app comes** (decision 0184): every small size goes by one token, `least-words`, on the
  graph's, the timeline's and the meters' canvases too. **An app that measures its small words sets it lower**, or to 0 for each
  part's own: `app.tokens.apply({ 'least-words': 0 })`.
- **`askWords` and `askSure`**: a name, or whether the person is sure, asked in a line of an app's code.
- **`Legend`**: what each colour means, beside any drawing; a button for each where the app puts parts of it away.
- **`CodeView` takes `marks`**: a line of the app's own, such as the one being run, tinted, with an arrow by its number, and kept in
  sight as it goes from line to line.
- **A key of the kit's that an app binds to something else says so**, once, in the console of a build for working on, and in `look`.
  `bind({…}, context, { takes: true })` takes it on purpose. `docs/first-app.md` has a table of the keys that are taken.
- **`not-typing` leaves what has the keyboard its own keys**: Space and Enter press a focused button, and letters and arrows go to an
  open list, where an app's keys took them.
- **An app names states for `look` to picture** (`states.ts`): a word, and what a person would do to come to it. One that fails to
  be come to, or looks as the app does when it opens, is told.
- The bench's sheet of states stays at its top as they come, where one that takes the keyboard scrolled it away.

## 0.215.0 (2026-12-15)

The bench tells no fault of what the kit's own table does.

- `look` took a column's handle, which stands half over the table's edge, for something that stands out of the panel, and a head
  with one for words cut short. It goes by the words themselves now.

## 0.214.0 (2026-12-15)

A line a chart is held against, and a band behind it (moonglass-165).

- **`Plot` takes `limits`**: a line across at a value, or a band from one to another, each with its word and a tone (an error, a
  warning, good, or quiet), drawn behind the series. The axis always has them in it, and a screen reader is told of them with
  the chart. Where series of several units stand in panels of their own, a limit says which by its `unit`.

## 0.213.0 (2026-12-15)

What is wrong is marked on a line of code (moonglass-165).

- **`CodeView` takes `problems`**: a line, the letters it is about where they are known, a sentence, and whether it is an error, a
  warning or a note. The line's number and the letters are marked, and each sentence is a line under the code that goes there as
  it is pressed. F8 and Shift+F8 go from one to the next. A screen reader is told of them with the box.

## 0.212.0 (2026-12-15)

A number box with its limits (moonglass-165), asked for by two fresh agents.

- **`NumberBox`**: a number typed, or stepped by the arrows (ten steps with Shift or Page Up and Down) or by its − and +, which go on
  while they are held. Digits may be grouped and the unit written after them. One past the limits is not taken: the box says
  why in a sentence, for `Field`'s `problem`, and the app keeps the number it had. Esc puts back what was there.
- The first app's example counts its items by it.

## 0.211.0 (2026-12-15)

Totals under a table's columns (moonglass-107, moonglass-165).

- **A column's menu has Total under it**: a number's sum, average, least or most; a date's earliest or latest; how many are ticked,
  filled in, empty or different. The line stays in sight as the rows scroll, and comes to what the view shows: a filter or a
  search changes it. A view keeps its own (`totals`, by the column's id).
- **`TableView` takes `totals`**, for a table with no views: what stands under each column, said by the app or by `totalSaid`.
- A view that a server shows offers totals where its source answers `totalled`, since its rows are never all in the page.

## 0.210.0 (2026-12-15)

A row is known by its key wherever rows are shown (moonglass-168).

- **`rowKey`** is taken by `TableViews`, `Cards`, `CalendarView` and `WeekView` as by `TableView`: a press begun on a row ends on it
  though others come above it, and a row dragged through a week is the one that is moved.
- **A table whose rows may be pressed and that gives no `rowKey` says so**, once, in the console, in a build for working on. One
  built to be shipped (`process.env.NODE_ENV` is `production`, as a bundler writes it where it minifies) says nothing.
- `panel.mjs look` builds an app for working on, and tells what the kit warns of.

## 0.209.0 (2026-12-15)

A table wider than its panel says that there is more (moonglass-169), from a fresh writer's app.

- Where columns are cut off at the right, the table's edge fades, until the last is in sight. A column cut off at a panel's
  edge had looked like the last, since the browser draws its scrollbar only as it scrolls. A row's tools held at the right
  edge keep the edge they had.

## 0.208.0 (2026-12-15)

A timeline of tracks (moonglass-165, decision 0183), asked for by three fresh agents and done by no part.

- **`TimelineView`**: spans in the look's colours on lanes, dragged across tracks of their kind, trimmed and snapped, free or
  rippling, with a ruler and a playhead. With no `onChange` it is only looked at. It is the video editor's timeline made a
  part, and the video editor is now one use of it.
- **A stretch of time is marked** on its ruler, with Shift and a drag or by I and O, and told by `onMarked`.
- `src/core/timeline.ts` takes any `Span`, not only a clip cut from a source. `TrackKind` is the app's own word.
- Page Up and Page Down go from span to span, and the one chosen is said to a screen reader. The video editor has that too.

## 0.207.0 (2026-12-15)

A look asked for whose sheet is not on the page is said, and no look lets another's colours through (moonglass-164).

- **`applyTheme` says it in the console**, with the sheet to import, where the look it puts on is not there. The page was drawn
  in the moon look's blues before, with nothing said. `lookMissing` is the same for a check, and each look's sheet says
  its name in `--mg-worn`.
- **Neutral and calm have tints of their own**, where the moon look's showed through. A test holds every look, dark and
  light, to saying every colour the kit has one of its own for.
- A graph's kinds are drawn in the look's own eight colours, a table's lines in its own line, and the video template's frame
  round its picture too: they were moon's blues in every look.

## 0.206.0 (2026-12-15)

Every part in the list has a picture of its own (moonglass-159, moonglass-158).

- **`docs/shots/parts/`** has a picture of each part as the demo draws it, and `docs/parts.json` and `parts.mjs --find` name it.
  114 of 175 had none, and the rest had one of a whole page.
- **`node scripts/partpictures.mjs`** takes them, over the demo as it is served. It is told by the parts themselves where they
  are drawn, so a new one that stands anywhere in the demo is pictured with nothing written for it. The gate says which
  part has none.

## 0.205.0 (2026-12-15)

A press ends on what it began on, though the lines under it are drawn anew (moonglass-168).

- **A menu asked for again while it is open keeps its list and its lines**, where no new press asked: `app.menus.show` made the
  whole list again, and a press in hand was lost with nothing said. The line lit stays lit by what it is and not by its number,
  and `menus.open.opening` is the same number for the same opening.
- **A line or a button moved on by what came above it, as it was pressed, still runs.** The browser gives that click to neither.
  It holds in any list whose lines have keys of their own.
- What a page's search finds is known by what it is, and not by its place, as results come. A table's rows are too, where the
  app says what by (`rowKey`): without it they are known by their place, as they were.

## 0.204.0 (2026-12-15)

A first app in minutes: one page for its writer, a small whole app to begin from, and a list that finds what is no part
(moonglass-166, decision 0182).

- **`docs/first-app.md`** is all an app's writer needs to read, under 900 words. A fresh writer had spent 5 min 28 s of 13
  reading before its first file.
- **`node scripts/panel.mjs new <name> --app`** makes a small whole app: items in a table, one open beside it, a chart, menus,
  a key for every command, kept in the browser, saved to a file, undone. `look` says what is wrong with one in under two
  seconds, a command with no key among it; `page` writes it as one page that opens by itself.
- **The list of parts has what an app calls and no component draws**: `keptStore`, `localFiles`, `History`, `Menus` and
  `mountTemplate`, each marked `code` with where it is. The writer's 25 askings are kept word for word: 18 of the 21 that
  something does were found as they were asked, and all are now.
- **`docs/templates.md` says plainly that an app may hand in a template of its own**, registered nowhere.
- `keptStore` is in `src/core/kept.ts`. **It is no longer exported from `templates/kit.tsx`**; `templates/index.ts` has it still.
- `localFiles` saves and opens in a sandboxed frame, by a download and a file box, where the browser's own dialogs threw.
- A table's `rowMenu` opens on a right click anywhere on its row, and not from its button alone.
- A chart's labels are cut to their share of the width, with the whole in a tip, where long ones ran over each other. The
  bar's small words under an app's title no longer run into its menus.

## 0.203.0 (2026-12-15)

A bench for a part of one's own: made alone, seen at once, put into the app as it runs (moonglass-159, decision 0181).

- **`node scripts/panel.mjs new <name>`** makes a small whole panel to change, with its states, its logic and a test: a list
  with one opened beside it, or with `--drawn` a line over two axes whose points are dragged.
- **`look <folder>`** answers in about three seconds: pictures of every state at three widths, dark and light and at the lower
  tiers, and what is wrong in words: errors, what stands out or is cut short, what the keyboard cannot reach, what has no
  name, a state that looks like another, types and tests. It ends with 1 where something is.
- **A state may name `keys`**, pressed by a real keyboard, and things dragged by a real pointer: `look` says where the
  keyboard went at each, and where it was left nowhere.
- **`bench <folder>`** is the same in a browser, drawn again as a file is saved, with what the panel holds kept.
- **`build`, then `takePart(app, address)`** puts it into an app that runs, or its new code in place of the old. Code that
  fails is not put in. The app says `shareParts(kit)` once. `putPart` and `takeOutPart` do it by hand.
- `docs/own-parts.md` is the one page to read.
- **The window has been seen on Windows** (moonglass-161): a page in a frame makes no peer connection there, nor does a frame
  in it, where 0.1.0 let both reach a relay over UDP and TCP. macOS is still not tried.

## 0.202.0 (2026-12-15)

The list of parts answers askings as people word them (moonglass-158).

- A fresh agent planned three editors by the list alone: its first 21 askings, worded as a person would, all came back with
  nothing. `findParts` now leaves out the words of a trade that no part knows, and hands back `{ part, does, lacks }`: the
  parts that do it, and those near it with the words they say nothing of. **It returned parts alone before.**
- `@also` over a part is the everyday words for it (kanban, log book), `@not` what it might be taken to do and does not,
  `@helper` a piece other parts are made with, found by its name alone. Its use is the first that leaves nothing out.
- What was asked is kept word for word (`test/partsasked.ts`, 99 askings and 72). The second set, asked by another agent
  after the list was mended for the first, found its part 43 times in 56 as it was asked; both sets have bettered the list.

## 0.201.0 (2026-12-15)

The backdrop's controls have no tier, and open with nothing lit (moonglass-163, from the owner).

- The Tier row is gone: the backdrop is drawn at the app's tier, always. A tier kept on a machine from before is let go of.
- Opened by its keys, the panel itself has the keyboard, where its first list wore a focus box at once; Tab goes into it.
- The figures beside the knobs and at its foot are in the panel's own type.

## 0.200.0 (2026-12-15)

One list of every part, written from the code, that an agent can search (moonglass-158, decision 0180).

- **`docs/parts.json`**: each of the 175 parts, with what it is for in a line, what it is given and what it tells the app
  (each option's type and what is said of it), the few lines that use it, its picture where there is one, and whether it
  stands as a whole panel. `scripts/parts.mjs` writes it in half a second from the compiler's declarations.
- **`findParts(parts, asked)`** (`src/core/parts.ts`) answers in a person's words, the best first, and answers nothing where
  no part does it. `node scripts/parts.mjs --find "rows on a calendar"` does the same at a prompt.
- A gate, `parts`: the list is what the code says, and no exported part is without its line or a use of it. 79 parts had no
  line, and have one.

## 0.199.0 (2026-12-15)

A drawer's button may collapse it to its edge in place of closing it (moonglass-162, for ArgoFab's argofab-88).

- `Drawer`, `AppDrawer` and `ViewDrawer` take `closes="collapse"`: the panel folding to the edge it stands at is drawn where
  the × was, pointing the way it goes, and its words are Collapse. It slides and tells the app as before.
- `closeKey` is the app's own key for it, as a person reads it, said in the button's tip in place of Esc.

## 0.198.0 (2026-12-15)

Background work: a small mark in the status line that opens what runs, and a choice of three (moonglass-139, for ArgoFab's
argofab-69).

- **`BackgroundWork`** is a mark for the window's foot: none while nothing runs, its dot moving only while something does,
  and said in words, what runs or how many things.
- Pressed, a small panel: each thing in the app's words with how much of the computer it takes; On, Quiet while I work or
  Paused, each with a line under it; how long a pause lasts; and a way to the details.
- The app gives the words and the figures, and does what a choice means. The demo's Background work has every state.

## 0.197.0 (2026-12-15)

Storage: a settings section that says what takes the room and frees some of it (moonglass-138, for ArgoFab's argofab-70).

- **`StorageSection`** is the whole of it: a bar in parts with each part's name and size and the room left, when it was
  counted, Free up space, and what takes the room, line by line. An app gives the figures and does the freeing.
- **`AmountBar`, `Breakdown` and `FreeUp`** are its pieces, each usable alone, and as well for memory, graphics memory
  or a plan's limits: `said` words an amount, sizes in plain units unless given.
- The app's own parts have the colours, the largest the first; what is not the app's (`others`) stands after them in a
  quiet grey. What is said after a name stands under it where it does not fit, never cut.
- The bar says in words that it is nearly full, or full. A line opens to what it is made of, by the keys of any tree, the
  largest first, under three headings an app may word itself: yours, can be made again, kept for a time.
- Free up space is a list to tick, each with what comes back and what it costs to make again, the sum as it changes; then
  how it goes, what was freed, or why it was refused, with what was ticked still ticked.
- Not counted yet, counting, nothing kept and could not be counted are each said. The demo's Storage has every state.

## 0.196.0 (2026-12-15)

A comment on words may carry files, and an app opens a thread by its id (moonglass-148, for ArgoFab's argofab-86).

- `CommentSource.start` and `reply` are handed the files with the words, where the source says `takesFiles`; a comment's
  `files` are drawn under it as a message's are. Until now a picture pasted into a comment's box was lost with nothing said.
- A source that takes none offers none, and files pasted or dropped are refused in a sentence (`noFiles` words it). Any
  `Composer` does the same by its `noFiles`.
- `onOpens` of `CommentedText` and `CommentedProse` hands the app what opens a thread by its id: its words and it brought
  into view, shown though it is resolved, the keyboard in its reply with `{ focus: true }`, and false where there is none.

## 0.195.0 (2026-12-15)

A button pointed at has no bright line at its edge, and every light is the app's own accent (moonglass-150, from the owner).

- A button pointed at has a soft light outside it (`--mg-hover-glow`, a look's `--look-hover-glow`), where it had what a
  chosen thing has: a line at its edge and a light in a fixed cyan. A primary one brightens a little, and that is all. The
  keyboard's focus keeps its line and its glow, so the two are told apart.
- `--mg-glow` is that soft light alone, with no line. It, every light of the glow look, a chosen row, a tool pressed, a row
  ticked and a button held down are made from `--mg-accent`, so an app that sets its own accent has no cyan left.
- A test holds it: no stylesheet writes the default accent's numbers where it is not set.

## 0.194.0 (2026-12-15)

A view opened gives the keyboard to its first stop that is shown (moonglass-132).

- `openView` gave it to the view's first button even where that was hidden (a box's Exit full screen, seen only in full
  screen), so such a view took no keyboard. It now goes to the first stop that is shown, and nowhere where none is; so does
  a peek as it closes. `firstShownStop` in `src/core/keyboard.ts`.

## 0.193.0 (2026-12-15)

A choice with a live preview beside it, and the preview box alone (moonglass-142, from the owner; decision 0177).

- **`PreviewBox`**: a page or a picture whole in a box, in a frame of no origin with nothing fetched: a title and a version,
  a bar with the page's colours, Reset and the app's own tools, larger by a press; being made, none yet, and could not be
  shown with Try again. An agent's preview for any app.
- **`PreviewChoice`**: choices, one or several, numbered, with that box beside them where there is room and over them where
  there is not. The preview is of the choice last looked at and stays as the pointer goes into it; the first choice's
  before that, not chosen.
- A page says its size (`bridgeSize`, `sizeScript`, `withSizeScript`; written by the kit into one given as `html`). It is
  laid out so that all of it is seen and scaled into the box, measured again as it grows. Each page is loaded once and kept.
- The rules are `src/core/preview.ts`. The demo's Previews, from the palette; `test/preview.mjs` with the shot
  `preview-choice`. ArgoFab can drop its own box, bar and fitting.

## 0.192.0 (2026-12-15)

`ExtensionsView` says the app's own sentence where nothing is offered (moonglass-140, asked by ArgoFab's argofab-62).

- `empty`: words, or what the app draws, so an app can say how an extension comes to be there; the kit's sentence is the
  default. With none offered the box is no list any more.

## 0.191.0 (2026-12-15)

With motion off, a backdrop with nothing that moves draws once and then rests (moonglass-146).

- The flowers, the snow and the rain have nothing on them with motion off, and the layer still drew their ground about
  four times a second. It is now drawn once, and again only as the size, the tier, the motion or the scene changes: no
  frame is asked for and no timer runs between. `stats().still` says so.
- A scene says it by `still(pace)`. The bubbles do not: with motion off they are near still, not gone (0010), and keep
  their four frames a second.
- Nothing needed those frames: the composer's glass takes what is behind it from the page, not from the layer.

## 0.190.0 (2026-12-15)

A tour waits for Next, with Autoplay a box on its card, and a stop lights what it speaks of (moonglass-147, from the owner,
and moonglass-144, from ArgoFab's argofab-80; decision 0178).

- **It waits at each step**: Enter, Space, → or Next goes on, and Done ends it. Space no longer pauses, and Pause is gone.
- **Autoplay**, off at first, has it go on by itself once a step's words have had time to be read, a thin line saying how long
  is left. It waits while the pointer or the keyboard is on the card, and where a step holds. `autoplay` says how it begins
  and `onAutoplay` is told each turn, for the app to keep. A tour's `pace` is now the least a step shows so.
- Each step is read out once, with Next. `tourPause` is gone; `tourAuto` and `tourShows` are new.

- A step may say its `light`: a target or up to six, lit instead of what it presses. They are looked for again once the
  step is done and what it opened stands still; until any is there, the target is lit. Left out, a step is as it was.
- The card stands beside all that is lit. Where no side has room it stands where it covers the least and never over a lit
  thing's heading (`cardBeside` takes several boxes; its side is then `over`), where before it went to the middle.
- The card is moved by hand, by a drag anywhere but on its buttons or by Alt and an arrow (Shift for farther); at the next
  step it stands by itself again.
- A page that already answers a tour needs nothing new. The demo's Tour has a second one, What a step lights.

## 0.189.0 (2026-12-15)

The window hears only its own page, looks at an icon's size before it reads it, and opens the system's browser only for a
person's press (moonglass-152 and 155, from a review).

- **A page in a frame cannot speak to the window.** On Linux and macOS it could reach the window's channel, and so ask it to
  close or to move. What the app's page asks now goes by `moonglassDesktop.ask`, with a word made for each window that no
  frame can read. `askMessage` is gone. The window is 0.2.0:
  build it and the kit together, since one from before does not hear the other and the system's title bar stands. Tried on
  Linux in a real web view, unseen: the frame closed the window before and does not now. Not yet tried on Windows or macOS.
- **A page in a frame makes no peer connection** (moonglass-161), so it cannot hand what it was shown to another machine.
  The window takes it from every frame before the frame's scripts run; the app's own page keeps it. On Linux the web
  view's own switch is off as well. Not yet tried on Windows.
- A page written into a frame (`srcdoc`, as every `PageFrame html` is) was never shown in the window on Linux, since the
  window refused its address. It is now; macOS asks the same way.
- An icon (`--icon`) that says it is larger than 1024 each way is refused by its header, before any room is made for it.
- The system's browser is opened by a person's press on a link of the app's own page, or by a window the page opens as it
  answers one. A page in a frame, and a page that goes elsewhere by itself, opens nothing. An app that went to the web by
  `location` in the window does so by a link now.
- A file the page saves was put in Downloads with nothing said; the page now says so, or that it could not be saved.
- Full screen says for a few seconds that Esc leaves it.

## 0.188.0 (2026-12-15)

The backdrop's controls are a part, opened by a key that no list says (moonglass-149, from the owner; decision 0179).

- **`<BackdropControls app={app} turnOn={…} />`**, one line in any app with a `Backdrop`: Alt+Shift+B opens and shuts a
  small panel over the page, moved by its head. The scene, and what that scene has: a palette, density, speed, a hue or a
  wind; the tier the backdrop alone is drawn at; and a line of figures, read only while it is open.
- What is changed shows at once and is kept on that machine; Reset gives the app's own again. Another scene picked in the
  app's own setting afterwards stands.
- With motion off, or with no backdrop drawn, it says so and turns it on. `keys` gives it another key, or none with null.
- The palette, the shortcuts sheet and the Hotkeys page leave it out, by its name (`UNLISTED`); an app that lists commands
  itself asks `isListed`.
- Alt with a letter that types a sign, as on a Mac, is heard as that letter.
- The demo's backdrop page uses it in place of a panel of its own.

## 0.187.0 (2026-12-15)

The flowers backdrop's petals are curved in three dimensions and flutter down (moonglass-134, decision 0176).

- **A petal is a small curved mesh**, cupped, its tip curled back and its edge waved, each a little different; turned any
  way it shows its curve, never a straight line. Its light is soft over the bend and comes through it from behind.
- **It flutters**: it swings from side to side, tilting into each swing and slowing at its ends; a few spiral, and a
  turn right over is rare. Petals come a few together on a breeze, then a gap, fewer and larger than before, with at most
  three large ones close to the eye and out of focus.
- **Autumn and wildflowers have outlines of their own**: beech, maple and ginkgo leaves; violet, buttercup, cornflower,
  daisy and cosmos petals. A whole blossom is five of the same petals round its stamens, and is rarer (`blossoms` 0.04).
- The core lays the triangles out and each rung draws the same ones: about a millisecond of script a frame. `packPetals`
  is gone; a painter takes `layPetals`. The density asked for gives one petal for each 50,000 square pixels, from 32,000.
- They pass behind what is read as before (0166), with the tiers and reduced motion as they were.

## 0.186.0 (2026-12-15)

A drawer slides in from its edge and out again, everywhere, by default (moonglass-145, from the owner; decision 0175).

- **Presence has a kind `drawer`** with the `edge` it stands at: all of it from that edge and back, by its place alone,
  never faded, as large from its first frame. It slides at the reduced tier too; with motion off or at flat it is there
  at once. Turned round on its way it goes back from where it is.
- The kit's drawers, the starter's menu and the side peek are drawn by it. Another thing shown in an open peek fades in
  with no second slide, and the link that opened a peek shuts it when pressed again.
- **`ViewDrawer`** is a drawer over any view: a head, a body and a foot, shifting nothing under it. `at` names what it
  shows; another fades in, the same one pressed again closes it. The keyboard goes in and back. Its width is dragged or
  moved by the arrows (`size`, `onSize`), and in a narrow view it is a sheet from the bottom.
- `useChanged` with `data-changed` fades in what is new in a thing already open. `slideOf` is gone from the core.
- The demo's Card drawer, from the palette; `test/edges.mjs` samples every one of them frame by frame, with the shot
  `view-drawer`.

## 0.185.0 (2026-12-15)

What an agent is doing: one line that opens to its steps (moonglass-143, for ArgoFab's argofab-73).

- `Doing`: a name, then what is being done and how far ("Choosing the stack, 2 of 4"), opened to the list by a press, Enter
  or Space and closed by Esc. `DoingList` is the list alone.
- Each line is waiting, doing or done, told by its mark's shape and its word and never by colour alone. A long one folds to
  two lines with "more"; a long list scrolls in its own room (`--mg-doing-most`, 240 px) with the one being done in view.
- `sinceAfter`: how long the line being done has stood, said in whole minutes once it has stood that long. Nothing spins or
  runs at rest.
- A change slides in, at once with motion off, and is read out once as it settles; several at once are one.
- The lines are the app's (`DoingStep`), in its order; with none, nothing is drawn. The rules are `src/core/doing.ts`.
- The demo's Doing, from the palette; `test/doing.mjs` with the shot `doing`.

## 0.184.0 (2026-12-15)

Pressing what opened a menu, a list or a popover again closes it, in every part (moonglass-141, from the owner).

- **The rule is the kit's** (decision 0174) and an app does nothing for it: `app.menus.show` from a button already open
  from that button closes it, opening from another button moves it there, and a right press elsewhere moves a context
  menu. The menus, popovers, pickers, date and colour fields, the composer's lists, All tabs, a chart's bar and the
  templates' menu bar stand on it.
- **By the keys**: ↓ on a button that opens a menu opens it, its first line lit. Opened by Enter or Space a menu has nothing
  lit: Enter or Space again closes it, ↓ lights the first. Esc gives the button the keyboard back.
- A menu an app asks for again with no press since, as what it holds comes, is drawn anew and stays open.
- The button says `aria-expanded` while its menu is open.
- A swatch with `pressOpens` (the colours of `PaletteBar`) closes on a second press, so a double press there ends closed.
- `test/openers.mjs` presses everything that opens something twice, in every view of the demo, the starter and every
  template; a part added later is in it by itself.
- A menu that is a choice of one rests on the line checked as Enter opens it, and Enter again keeps that.
- An app's check that chose a menu's first line by Enter, Enter now needs ↓ between.

## 0.183.0 (2026-12-15)

The glass composer's buttons are round, and Tab goes from its field to Send (moonglass-135 and 136, from the owner).

- **+ and Send are circles**, 38 px each way, at rest, hovered and with the keyboard; before they were 32 by 38, so their
  ground and the focus glow were ovals.
- **Send stays a Tab stop while nothing is written.** It is `aria-disabled` then, not `disabled`: still faint, its tip
  says to write something first, and a press or Enter on it puts the keyboard back in the field and sends nothing. A
  composer turned off by the app (`disabled`) is as before. The bar's Send and its second send are the same.
- An app that styles or tests a faint Send by `:disabled` reads `[aria-disabled='true']` now.
- **The desktop window's minimise, maximise and close are no Tab stops**, and a press on one leaves the keyboard where it
  was. In the window the palette has the three as commands (`window.minimize`, `window.maximize`, `window.close`).
- `test/composer.mjs` (the shot `composer-round`), `test/composerbar.mjs` and `test/desktop.mjs` cover them.
- `test/swatches.mjs` waits for an opened picker's square to have the keyboard before it focuses a strip; it failed once
  in 201 runs.

## 0.182.0 (2026-12-15)

An area drag called off by Esc places nothing (moonglass-133, found by ArgoFab's argofab-59).

- In `Pins`, Esc while a press is held calls the press off wherever the keyboard is: its box goes, and its release and
  the click that ends it place neither an area nor a spot. Before, the click placed a spot. A press not yet a drag is
  called off the same; the next press is as usual.
- A press the browser takes away (`pointercancel`) lets its box go too.
- `test/pins.mjs` covers a drag and a press called off, with the keyboard on the surface and off it. ArgoFab can drop its
  own swallowing of that click.
- The count in 0.181.0's notes is put right.

## 0.181.0 (2026-12-15)

Checks that open a view wait for it to take the keyboard first (moonglass-130).

- A view opened is given the keyboard in the frame after it is drawn; on a busy machine that frame could come after a
  check had already pressed, read or let go of the keyboard, and a shot caught the view's focus or missed it.
- `viewOpened(page, { letGo })` in `src/check/browser.mjs` waits two frames, by which that one has passed, and with
  `letGo` then lets go of the keyboard. Every check that opens a view (67 of them) calls it as the view opens; the custom
  waits in six are folded into it.
- `prose-fences` is taken again at rest: its baseline had been taken with the first Copy holding the keyboard.
- The whole suite ran in three copies at once: 480 of 483 passed, the three `fences` (whose shot is the one above), and
  fences 3 of 3 after.

## 0.180.0 (2026-12-15)

Pins knows areas: a comment on a box, drawn and drafted by the kit (moonglass-131, from ArgoFab's argofab-46).

- A pin is a spot or an area: `Pin` keeps `w` and `h` (fractions of the surface, `x` and `y` its corner), and `onCreate`
  is told them (decision 0173).
- In comment mode a drag draws a dashed box and opens the draft at its corner; a click is still a spot. With the keyboard
  on the surface the arrows move a cursor, Enter begins a box and Enter again ends it, Esc leaves it. A draft's composer
  now takes the keyboard as it opens.
- A pin on an area is drawn as its box, faint in the accent, its number at its corner, lighter while its marker is
  pointed at or open. The sums are pure (`areaOf`, `cursorMoved`, `isArea`).
- ArgoFab can drop its `ui/areas.tsx`. The demo's Pins has a pin on an area; `test/pins.mjs` covers areas.

## 0.179.0 (2026-12-15)

Pins hears Esc from the instant a thread opens (moonglass-129, found by ArgoFab's argofab-47).

- `Pins` listened for Esc only once a thread or a draft was drawn, so an Esc pressed in the same instant as the press
  that opened it was lost, and the thread stayed open. It now listens all along and closes what was asked to open,
  drawn or not.
- The demo's Pins (from the palette), comments pinned on a picture of the line; `test/pins.mjs`, which fails on the Pins
  before this and passes with it.

## 0.178.0 (2026-12-15)

A 3D model on its stage (moonglass-126, the last of M8's five parts).

- `modelIn3d` (the three module) takes a model the app has read into a three object and draws it on the module's
  surface: among the page's colours over a floor, turned, zoomed and moved by the keys and gestures every surface has, and
  drawn only while something moves; it says how large the model is and how many triangles it has (decision 0172).
- `ModelStage` draws Mythwright's stage round it: Reset view, Fit and Floor in a bar with the line, the room it is drawn
  in, 0 to reset; with no model, that it is being read or why it cannot be drawn. The kit's parts never import three: the
  two meet at `ModelShown`, which an app drawing its model another way can make too.
- The figures are pure in `src/core/model.ts` (`modelSizeSaid`, `wholeDistance`, `floorOf`).
- The demo's Model (from the palette), a small car built of boxes; `test/model.test.ts` and `test/model.mjs` with the shot
  `model-stage`.

## 0.177.0 (2026-12-15)

A diagram the app reads and the kit lays out (moonglass-126, the fourth of M8's five parts).

- `Diagram` is plain values: things (words, a shape, a hue of the eight) and links (words, dashed), down the page or
  across. The app reads its text into it; the kit reads no diagram language (decision 0171).
- `layDiagram` lays it out in layers: links that turn back taken forward, each thing a layer past the furthest linking to
  it, a link past a layer bending through it, layers ordered by their neighbours and placed under them where there is
  room, links between the same two things bowed apart. The same diagram always lays out the same.
- `DiagramView` draws it as elements as Mythwright's client draws a diagram: in the page's colours with Mythwright's eight
  hues, fitted to its column up to 1.6 times its width or scrolled (`diagramWidth`), said by its name and links; Open
  (or a press) opens it whole, panned and zoomed by the keys every surface has; Full screen; Code. One the app could not
  read, or with a link to nothing, is its code with why under it.
- A surface given the keyboard before it began listening (a dialog's first stop) takes the navigation keys at once
  (`navigate`).
- The demo's Diagrams (from the palette), reading a little of mermaid's flowchart; `test/diagram.test.ts` and
  `test/diagrams.mjs` with the shot `diagrams`.

## 0.176.0 (2026-12-15)

A block of code run by the app (moonglass-126, the third of M8's five parts).

- `CodeRun` draws a block's Run and its last run as Mythwright's client does: a bar with Run and how it ended (its code,
  how long, its build, who and when), in the error ink where it went wrong; what it printed, its errors, why it was
  stopped and its hidden tests; that it ran an earlier text, printed more than is kept or ran with no wall (decision 0170).
- The kit runs nothing: `onRun(allow)` answers how it ran, a question to ask first (Run it, Not now) or a refusal. `unable`
  draws No Run, saying why; `mayNot` leaves Run there not to be pressed. Run keeps the keyboard while it runs; a question
  takes it to Run it and Esc gives it back. The words are pure in `src/core/coderun.ts`.
- A Prose fence is handed `code`, Prose's own drawing of the block, so an app puts Run under it.
- The demo's Code runs (from the palette); `test/coderuns.mjs` with the shot `code-runs`.
- `test/mentions.mjs` waits for the view to take the keyboard and lets go of it before it measures, as `linesettings` now
  does: the shot `mention-chips` is the mentions at rest, no card shown.

## 0.175.0 (2026-12-15)

A page's blocks in columns (moonglass-126, the second of M8's five parts).

- `LayoutColumns` lays two to four children side by side as Mythwright's page does: 20 px apart, 10 px over and under,
  each column's blocks 8 px apart, even unless the app hands `shares` (decision 0169).
- Where the app gives `onShares`, a handle stands in each gap: dragged, the widths follow at most once a frame and the app
  is told once as it is let go, Esc calling it off; by the keys a separator, the arrows 2%, Shift 8%, Home and End to the
  least. No column is narrower than 15%. Under 560 px of its own width the columns stand one over another, no handles.
- The sums are pure in `src/core/pagecolumns.ts` (`test/pagecolumns.test.ts`). The demo's Page columns (from the
  palette); `test/pagecolumns.mjs` with the shot `page-columns`.

## 0.174.0 (2026-12-15)

Three checks that failed in the whole suite at 0.171.0, each fixed at its cause.

- `resting`: a near petal that slid off a heading and round its corner could hover by the side, the flow along the edge
  holding its fall up, rising and falling across the same few pixels. Within reach of what is read a near petal now keeps
  falling at half its fall at least (`src/core/flowers.ts`); `test/chatter.test.ts` holds it, with even and uneven frames.
- `linesettings`: the view is given the keyboard a frame after it is drawn, which a busy machine held back past the
  check's blur, so the group was drawn with its focus edge in the shot `switch-setting`. The check now waits for the view
  to have the keyboard before it lets go of it.
- `barmenus`: the Writer listened for the words chosen only once its effect ran, late on a busy machine, and missed words
  chosen before; it now reads the selection as it begins to listen.

## 0.173.0 (2026-12-15)

A mention as Mythwright's (moonglass-126, the first of M8's five parts).

- `MentionChip` of a `kind`: a person and an agent as their words underlined 1 px 0.2em under them, a page and a card
  as a chip 5 px in on the look's third grey with a 14 px icon (the app's, or a plain ring) 4 px before its title at 500
  over a 1 px rule, as Mythwright's client draws them (0168).
- Who it is (`card`, shown as it is pointed at after 350 ms or has the keyboard, Esc putting it away) and what it opens
  (`onOpen`, by a press, Enter or Space) are the app's. It is drawn in prose through a mark's `draw` and in a field alike.
- The demo's Mentions (from the palette); `test/mentions.mjs` with the shot `mention-chips`.

## 0.172.0 (2026-12-15)

A tour's step says when it is done, and the card keeps the keyboard after a press (moonglass-128).

- The flake: `test/tour.mjs` once waited its 5 s for what Esc says, in the whole suite. The step that types into the
  page's search had not finished when the check pressed Esc, so the key went into the page's frame and not the tour.
- `TourPlayer` takes the keyboard back two frames after a step's act too, for what a press opens and gives the keyboard
  a frame later, and says the step whose doing is over as `data-tour-settled`.
- The check waits for the step, its doing over and the keyboard on the card before any key; six copies at once passed.

## 0.171.0 (2026-12-15)

Prose lets an app draw a fenced block (moonglass-125, mythwright-client's gap 298).

- `Prose`'s `fences`: a drawing for each language the app knows (` ```diagram `, a model, a block that runs), handed the
  block's words and drawn in the block's place as elements, never as HTML. One that answers `null` leaves the block to
  Prose's own code drawing; one that fails as it draws leaves it as code with the failure said under it.
- The demo's Fences (from the palette): a tally drawn as bars, a YAML block left as code, a drawing that fails.
- `test/fences.mjs` with the shot `prose-fences`.

## 0.170.0 (2026-12-15)

The look switch's words and order are the app's to say (moonglass-124, mythwright-client's gap 297).

- `wearAppearance` (and `wearLooks`) take `order`, the three in the order offered, and `names`, what any is called:
  `{ order: ['system', 'light', 'dark'], names: { system: 'Automatic' } }` says Mythwright's Automatic, Light, Dark. The
  switch, Help's look settings, the palette's commands and the key going round them follow; the kit's Dark, Light,
  Follow the system where an app says nothing. A wrong order or name is refused in a sentence (`appearanceWords`).
- `appearanceWordsOf(app)` reads them back. The starter says them with `?appearance=app`.
- `test/lookwords.test.ts`; `test/appearance.mjs` covers the kit's words and an app's own.

## 0.169.0 (2026-12-15)

No two parts share a root class (moonglass-123, mythwright-client's gap 296).

- The sketch canvas is `.mg-sketchcanvas`, its parts `.mg-sketchcanvas-*` (its bar, stage, shapes, cursor and words);
  a visual's Sketch keeps `.mg-sketch`. Its colours are still `--mg-sketch-*`. (0.166.0 had named its root `.mg-slate`.)
- Two more pairs found by the same test and parted with their looks kept: a panel's slider and readout value is
  `.mg-control-value` (`.mg-value` is a value view's), and a panel's choice of a few `.mg-control-choice` (`.mg-choice`
  is a card of ChoiceCards').
- `test/rootclass.test.ts`: no two stylesheets write the own rule of one class, but the table's, kept in two with why.

## 0.168.0 (2026-12-14)

Snow and rain backdrops (moonglass-118, the owner's words; decision 0167).

- `snow()`: flakes of a few sizes at three depths, swaying on a slow wind that changes now and then and turning as they
  fall, the nearest crystals and a little soft at full.
- `rain()`: thin streaks at the wind's slant, the near ones faster and the far ones fainter, with small splashes at the
  window's foot; quiet, not stormy.
- Both pass behind what is read, veiled; their ink is light over a dark ground and darker over a light one; flat draws
  none, reduced fewer and none soft, reduced motion none; a hidden tab rests them. The inspector reads a flake.
- One painter for each rung draws either (`src/backdrop/weather/`). The demo's scene picker and Settings offer both
  (`?scene=snow`, `?scene=rain`, `?ground=`).
- `test/weather.test.ts`; `test/weather.mjs` (each rung, the tiers, the cost at rest beside the flowers) with the shots
  `weather-snow`, `weather-rain` and `weather-snow-light`.
- Fixed: the demo's Tour (0.166.0) drew `.demo-tour`, the Help dialog's slide tour's own class, which padded the
  dialog's slides; the Tour's are now `.demo-guided`.
- Fixed: since 0.165.0 a `ZoomArea` with a border fitted its content to its box with the border, a pixel off; the room
  of a surface nothing lies over is inside its border again.

## 0.167.0 (2026-12-14)

Better petals (moonglass-119, the owner's words; decision 0166).

- Petals fall at three depths, the far ones smaller, slower, fainter and softer. Most pass behind what is read, veiled
  there (fainter, softer and a little greyer); only the near ones keep off it, and they fall beside it, so none gathers
  at an edge. One that comes close all the same slides along the edge the shorter way round, never back.
- A petal is cupped, deeper at its base and paler and thinner at its tip, lit from one side, glowing through against
  the light, with a faint vein, and flashing lighter as it turns edge-on; WebGL2 shades it as WebGPU does, and the 2D
  canvas draws its gradient and vein. Its colours are close tones of the palette's.
- Whole blossoms are rare (4%) and never born beside another.
- Reduced motion takes them away, where before they were near still.
- `test/flowers.test.ts` (the density round the question and the composer over 30 s among them), `test/flowers.mjs`;
  new shots of the petals.

## 0.166.0 (2026-12-14)

A guided tour of a page, played inside its frame (moonglass-122, the owner's words; decision 0165), for ArgoFab.

- A tour is plain data (`readTour`): steps of a target, what happens (point, press, type words, drag to, wait until the
  page shows a selector), a title and a line, and whether the step holds for the person; and a pace.
- `TourPlayer` lights the target with the rest dimmed, glides a pointer to it and presses, and says the words in a card
  with the count, Back, Pause, Next and Leave (← Space → Enter Esc). It goes on by itself at the pace, and tells the
  app done or left and at which step. At reduced, flat and with calm motion nothing glides.
- Over a page in a frame of no origin by messages (`framedTourPage`; the page's side `bridgeTour`, or `tourScript`
  written in), a page with no answer refused in a sentence; or over its own page (`ownTourPage`). Every template
  answers in `TEMPLATE_TOUR_WORD`.
- The demo's Tour plays one over the image editor; `test/tour.test.ts`; `test/tour.mjs` with the shot `tour-step`.
- Fixed: the sketch canvas (0.164.0) and a visual's sketch (0160) both drew `.mg-sketch`, so the visual's sketch was
  drawn as wide as its content and the canvas with a dashed edge. The canvas's root is now `.mg-slate`.

## 0.165.0 (2026-12-14)

Panels lie over the main viewport (moonglass-121, the owner's words; decision 0164).

- `Workbench` takes `main`, the view that is the dock's main viewport, and `viewport`, `over` (the default, also the
  layout token `viewport`) or `beside`. Over, the main group's body lies under the whole dock and the other panels
  stand over it, glass at full and solid below; resizing, folding, opening or closing one changes nothing in it.
- The room no panel covers is written on the body (`data-room`, `--mg-room-*`), and the room it was first fitted into
  is kept as panels move (`data-room-kept`, `--mg-kept-*`); `roomOf` and `keptOf` read them, `.mg-in-room` and
  `.mg-in-kept` place a part in them. `src/core/room.ts` has the sums, with tests.
- Fit, F and a zoom by the keys go by the room in `ZoomArea`, the graph and the image editor; a three surface sees its
  scene as in the kept room.
- The image, video and simulation templates name their main viewport and take the option `viewport`; the monitor's
  picture and the stage stay where they were fitted, their heads, transports and status line following the room. The
  image editor's status line no longer keeps a pointer's place unrounded after the pointer has gone.
- `test/room.test.ts`; `test/viewport.mjs` with the shot `viewport-over`.

## 0.164.0 (2026-12-14)

A sketch canvas (moonglass-120, decision 0163), for ArgoFab's Design your own.

- `SketchCanvas` is a blank slate of the app's size with Select, Box, Text, Line and Picture, a swatch for the fill
  and one for the stroke, a grid that can be shown, and undo and redo.
- Shapes are drawn by dragging, chosen, moved and resized by handles. They snap to the others' and the slate's edges
  and centres with guides, and to the grid where it shows.
- Everything is reachable by the keymap too (`sketchKeys`): a tool by its letter, the arrows and Enter to draw, Tab
  along the shapes, Alt and the arrows to resize, Delete, Ctrl+Z, and Ctrl+Shift+Z or Ctrl+Y.
- It takes and gives a list of shapes (kind, x, y, w, h, text, fill, stroke, order) and can be seeded with one. A
  wrong list is refused in a sentence. `sketchPicture` paints the slate to a PNG with nothing fetched.
- `History.replace` keeps a change that is still going on as one step.
- The demo's Sketch canvas; `test/sketch.test.ts`; `test/sketchcanvas.mjs` with the shot `sketch-canvas`.

## 0.163.0 (2026-12-14)

Keyboard focus as a soft glow, gliding with a row's mark (moonglass-116 and 117, the owner's words; decision 0162).

- `:focus-visible` is a glow in the accent, `--mg-focus-glow` (a faint 1 px edge and a 10 px blur), with no ring drawn;
  `--mg-focus-glow-inset` for a part that marks focus inside its box, and `--mg-focus-ring` under both. A look changes
  them by `--look-focus-glow`, `--look-focus-glow-inset` and `--look-focus-ring`. At flat, with no tiers worn and in
  forced colours, a plain ring. The parts' own accent rings take the same variables, and those drawn as a 2 px shadow
  inside (the graph's and a chart's stage, the slide stage, a day of the week and of the month, a navigable surface)
  are the inset glow. A chosen view tab, drawer tab or icon shelf with the keyboard on it keeps the glow its mark took.
- A part with a shadow of its own keeps it with the glow added: a pressed tool, a speed chosen, a calendar row. The
  kit's looks say `--look-chosen-glow: 0 0 #0000` for none, so the two can be put together.
- `Glide focus`: in a row whose choice follows the keys (a dialog's and a settings page's sections, the dock's tabs,
  `Segmented`, an immediate panel's choices) the keyboard is drawn on the mark and glides with it, at once with reduced
  motion; the section or tab with the keyboard draws nothing of its own. Help and settings' ring no longer jumps.
- `test/focusglow.mjs`: everything Tab reaches on the demo glows or has a mark of its own, none left as at rest, a
  shadow of its own kept; a plain ring at flat and in forced colours; the glow in a light look. `test/glides.mjs`: ↓ in
  the sections moves the mark with the keyboard on it, at once with reduced motion, a ring at flat. The 41 shots with
  the keyboard on something taken again, each looked at (some also lose a switch's glow taken off in 0.153.0, which
  their baselines still showed); `test/owncolours.mjs` puts the keyboard on its tab before its shot rather than racing
  the palette's hand-back.

## 0.162.0 (2026-12-14)

A colour chosen where its swatch is (moonglass-115, the owner's word; decision 0161).

- `PaletteBar`: each colour is a `Swatch` with its name; a press (or a double press, Enter or Space) opens its picker in
  a popover under it, the colour's hex typed there, the colour changing live, Esc putting it back with the keys on the
  swatch and a press outside keeping it. The bar stays as it is, every swatch and the app's tools in place: the editor
  row and Done are gone, and Reset is always drawn, offered once a colour is set. The swatch being chosen is marked
  only by its words lightening; the accent line under a colour set is gone.
- `Swatch`: `pressOpens` (a single press opens the picker, where it has no other job), words of its own after a small
  square of its colour (`.mg-swatch-chip`), the app's `data-` marks; a second press while open leaves it open, and Esc
  on the swatch itself closes it putting the colour back.
- The demo's Framed colours has a tool of its own on the bar; `test/framedcolours.mjs` holds the picker under its
  swatch by its box, the bar and the tool in place, the mark, live colour, Esc, Enter, Tab and a press outside, with
  the shot `colour-bar` taken again with the picker open.

## 0.161.0 (2026-12-14)

Mythwright's client's last frames and a visual's sketch: a frame's leave, a visual's older tongue and library, no grip
against the words (moonglass-109 to 112 and 114, gaps 290 to 293 and 295; decision 0160).

- `PageFrame may`: `forms`, `modals` and `popups` let beside its scripts (`frameSandbox`), never its own origin (gap 290).
- `FramedPlayer` plays a visual of the older tongue too, `{ visual: 'time', at, playing }` heard and play, pause, a
  seek and a restart asked in it (`simHeard`, `simAskAs`; gap 291); its `policy` and `may` go to its frame, so a
  visual's HTML may reach the library the app names (gap 292).
- `handleFit`: no grip against the words; below the grip's room before them, nothing, as Mythwright draws none in a
  margin of 20 px (gap 293). The handle's `tight` is gone.
- `Sketch`: what is written of a visual drawn in a frame that runs no script, or its plan's sentences as boxes
  (`sketchLines`), in a dashed edge 4 by 3 (gap 295).
- The demo's Visuals; `test/visuals.mjs` with the shot `visual-sketch`.

## 0.160.0 (2026-12-14)

A colour's transparency, and the one swatch every swatch is drawn with (moonglass-100 and 103, the owner's word;
decision 0159).

- `ColourField alpha`: a transparency strip under the hue over a checkerboard, the colour taken and given with it as
  `#rrggbbaa`, or `rgba()` where it was written so; a solid colour given back as it was written. A see-through colour's
  swatch is drawn over the checkerboard. `opened` starts with the picker open (`PaletteBar` opens it so, with alpha).
- `Swatch`: a single press the app's; a double press, or Enter or Space, opens the colour field's picker beside it with
  its words, the colour changing live, Enter or a press outside keeping it, Esc putting back what it was;
  `picker={false}` only shows. `SwatchPair`: two overlapping, with the app's swap and reset.
- The image template's brush and background colours are a `SwatchPair` (X and D as before, a small swap and reset
  beside them); the design inspector's colour is a `Swatch`. The picker is `ColourPicker` with `usePicked`, the rules
  `readColourAlpha`, `colourWritten`, `alphaKept` and `swatchGround`.
- The demo's Swatches; `test/swatches.mjs` with the shot `swatch-picker`, which also finds no swatch in a template
  drawn outside the part.

## 0.159.0 (2026-12-14)

Every app and template starts on a System look, with Dark, Light and Follow the system (moonglass-104, the owner's
word; decision 0158).

- The look `system`: the neutral greys an operating system draws its windows in and one quiet blue accent, dark and
  light, solid at every tier. Every template's first look (`theme` defaults to it) and the starter's.
- Every look the kit ships is dark and light: moon, neutral and calm have light variants beside Mythwright's three.
  `LIGHT_THEMES` is every theme.
- `wearAppearance`: the look switch, Dark, Light and Follow the system (the first), a palette command each, checked
  where chosen, and `look.appearance.next` on the keys the app gives; the choice kept for every app of the page's origin
  (`moonglass.look.appearance`), following the system's own live; `init` where an app starts before the person says
  (the demo starts dark, its checks drawn so). `AppearanceSwitch` draws it; `wearLooks` wears it.
- Every template has the three in its View menu and Alt+Shift+L; a command's `checked` is what a template's menu marks.
  The starter has the switch at its menu's foot.
- A canvas in the look's colours redraws as light or dark changes: the image template's ground (the look's second
  ground, no longer navy), the simulation's stage, the graph. The spreadsheet's error ink is the look's, and a
  property's switch when off is the look's third grey on a light look.
- `test/appearance.mjs` with the shot `system-light`; `test/lookwords.test.ts` reads every look's light ground.

## 0.158.0 (2026-12-14)

A framed page's palette, said by the page and changed by the host, and a bar of tools over it (moonglass-102, the
owner's word; decision 0157).

- `<meta name="palette" content="name: --var …">`: a page says the colours it is drawn with; `KIT_PALETTE` is the kit's
  tokens so, and an editor template exported as one file says it (`scripts/template.mjs`).
- The page's side, `bridgePalette(word)`: its palette said to its parent (on the hello, and once as it loads), the
  colours set by `{ <word>: 'palette', set }` on `:root`, a six-digit hex keeping each variable's transparency, a name
  left out put back; its parent alone heard. `paletteScript` and `withPaletteScript` write it into a page as it is.
- The host's side: `paletteHello`, `paletteSet` and `paletteHeard` in `src/core/framepalette.ts`; `useFramePalette`
  and `usePalette`.
- `PaletteBar`: a row an app adds its tools to, the colours first, a swatch each with its name opening `ColourField`
  with its picker, Done and Esc, Reset; a colour set marked by a straight accent bar, never a glow.
- The demo's Framed colours page; `test/framepalette.test.ts` and `test/framedcolours.mjs` with the shot `colour-bar`.

## 0.157.0 (2026-12-14)

A page played in a frame from an address, and what stands while a thing is made, as Mythwright's Visual (moonglass-97,
98 and 99, gap 254; decision 0156).

- `PageFrame src`: a frame of no origin loaded from an address the app was handed, keyed by it; `frameRef` and `onLoad`.
- `FramedPlayer`: the host's side of the protocol `bridgeSim` is the page's side of: a hello as the frame loads, its
  state heard from that frame alone, `TransportBar` and `FullButton` under it; `playedModel`, `simHello`, `simAsk` and
  `simStateHeard` in `src/core/simplayed.ts`.
- `Standing`: a dashed box 10 by 12 px in at 13 px in the dim ink, solid in the text's ink where it failed, an act at its
  right, its stages and how long so far by its own clock (`sinceSaid`).
- The demo's Played page, with `demo/framedsim.html` served at an address of its own; `test/simplayed.test.ts` and
  `test/played.mjs` with the shot `standing`.

## 0.156.0 (2026-12-14)

A page being written, as Mythwright's: the app's own Comment, a page's line and New page, the grip alone, sides as
written (moonglass-91, 93, 94 and 95, gaps 250, 252, 253 and 255; decision 0154); the targeting display in the look's
own greys (moonglass-101, the owner's word; decision 0155).

- `CommentedProse onReady(begin)`: what begins a thread on the words chosen, for an app's own Comment;
  `ownComment={false}` draws none of the page's own beside them.
- `PageLine` and `NewPage`: the page's line and "New page" Prose draws, for an editor's view to draw alike; the token
  `prose-page-line-top` (2 px) for the room over a page's line.
- `BlockHandle room`: the + and the grip, the grip alone, the grip against the words, or nothing, by the margin's room
  (`handleFit`).
- `ChoiceCards look="written"`: each side's words as written, their lines kept, under its name in small capitals, as
  Mythwright's Yours and Theirs (13 on 18.85 in its own type, as Mythwright draws it, not mono).
- The backdrop's targeting display reads every colour from the look: `--mg-hud-ink`, `--mg-hud-ground`,
  `--mg-hud-value`, `--mg-hud-leader`, `--mg-hud-rupture` and `--mg-hud-alarm`, greys and muted hues by default;
  `--mg-hud-ink: var(--mg-accent)` brings the accent back. `hud.ts` names no colour of its own.
- Fixed: 0.154.0's `ChoiceList` took the class `mg-choice-list`, which an immediate panel's choice already wears, and
  `mg-choice-words`, which a `ChoiceCards` card does; they are `mg-choicelist` and `mg-choice-pill-words`.
- The demo's Writing row (a page's line, New page, Yours and Theirs), Spec with a bar and Narrow margin;
  `test/pagewriting.mjs` with the shot `grip-alone`; `test/writingrow.mjs` with the shot `choose-written`;
  `test/inspect.mjs` holds the display's colours.

## 0.155.0 (2026-12-14)

The row of tools over a page being written, as Mythwright's: kinds of line, a to-do list, rules between runs, and
Comment at its size (moonglass-90 and 92, gaps 249 and 251; decision 0153).

- `ComposerTools groups`: tools in runs with a rule between, 1 px in the line's colour, 6 px from the tools either side.
- `ComposerTools kinds`, `kind` and `onKind`: ¶ and ▾ 36 px wide at the end of the first run, opening the kinds of line
  the app offers with the one the caret is in checked (`LineKindOffer`).
- The format tool `todo`: a to-do list, each line begun with `- [ ] `, drawn as a ticked box.
- `IconButton look="worded"`: an icon and its words 30 px tall at 12.5 px on the look's line, 8 px in and 6 apart, dim.
- The composer bar's menu takes a `checked` line, marked ✓ and given the keyboard.
- The demo's Writing row; `test/writingrow.mjs` with the shot `writing-row`.

## 0.154.0 (2026-12-14)

A list of many choices, in groups, with a find box (moonglass-89, for Mythwright's decide blocks and ArgoFab's
interview; decision 0152).

- `ChoiceList`: choices as Mythwright's decide grid draws them, a row of pills up to four, two columns up to eight and
  three past, the first ten numbered; in the groups the app names, each under its heading with its count, folded past
  six with "N more"; past twelve a find box over them narrowing them by every word typed. One chosen, or several with
  `many`; the arrows walk them across the groups, Enter or Space, 1 to 9 and 0, ↓ from the box and ↑ back to it, Esc
  empties it.
- `src/core/choicelist.ts`: `choiceColumns`, `choicesFound`, `choicesLaid`, `choiceKey`, `choiceOfKey`, `choiceMoved`,
  `choiceToggled`, tested in `test/choicelist.test.ts`.
- The demo's Long choices (three, eight, forty in five groups of which several may be chosen, sixty in six groups);
  `test/longchoices.mjs` measures it beside Mythwright's decide grid, with the shot `long-choices`.

## 0.153.0 (2026-12-14)

A switch that is on no longer glows.

- The full tier's chosen glow is taken off a switch's knob: a switch says it is on by its track and where its knob
  stands, at every tier, as the reduced and flat tiers already drew it. Buttons on hover and pressed tools keep it.

## 0.152.0 (2026-12-14)

The bar's tools spaced as Mythwright's, the caret menus' ground, the client's last glyphs and an agent's ink (gaps 241,
243, 246, 247 and 248).

- A bar tool's words and its ▾ 6 px apart, as every button of Mythwright's: a tool with a menu 6 px wider, the bar over
  chosen words as wide as Mythwright's (gap 241).
- `--mg-caret-menu-ground` and `--mg-caret-menu-depth`: the `/` menu's and the bar's ground and shadow, which
  Mythwright's looks say as their second grey and their deep shadow (gap 243). The shot `bar-menus` taken again.
- The glyphs `mockup` (gap 246), `sync`, `pause-circle` and `code` (gap 247); a project's own page carries the app's
  mark, drawn by `Glyph path`.
- `--mg-agent`: an agent's ink, said by each of Mythwright's looks as its agent colour, dark and light, the record's in
  the rest, and worked out by `wearOwnColours` (gap 248).

## 0.151.0 (2026-12-14)

Mythwright's last small parts: a peek's own row of tabs, the window's tabs, linked rows and days, a column's menu's
lines, an agent's line over its keys, colours of one's own, a loading screen, a find box over grouped offers, a
comment's mark and who is here, a path's legend, rules between groups of cards, New page at the end and a month's head
(gaps 146, 147, 148, 182, 205, 208, 226, 233 to 237 and 284; decision 0151).

- `untitled` on a route: a peek showing it says no title in its head; `ViewTabs look="drawer"` as Mythwright's
  `DrawerTabs`, 30 px tabs 6 px in and together, each as wide chosen as not, a count " (3)" faint (gap 182).
- The tokens `tab-sizing` (`words`, `even`) and `tab-width`: the dock's tabs all 220 px, narrower together down to 76; a
  + 1 px after the last tab where the app registers `tabs.new`; `app.tabLines`, an app's lines first in every tab's menu
  (gap 205).
- A field's `kind: 'link'` draws the rows it names as chips by `linkTitle`, opened by `openLink` (`LinkedRows`);
  `dayAs: 'words'` says a day as Mar 1, 2026 (gap 208).
- `columnMenu.lines` given the kit's lines, `onMark` the head's mark a button; a menu line's `said` at its end and
  `quiet` words, a heading as a `note` (gap 226).
- `underLead`: a row's own line where lines stand under it, 30 px as Mythwright's agent's (gap 284).
- `wearOwnColours`: eight colours worked out into every colour a look says and worn over it (`ownColourList`), refused
  in a sentence where they cannot be read (gap 146).
- A loading screen: `.mg-booting` in the page before any script runs, `bootingLinesSheet` for its lines, `booted()` (gap
  147). The demo shows it with `?booting`.
- `FindOffers`: a find box over grouped offers in a `Popover` 340 px wide (gap 148).
- A `Reply`'s `mark` after its time ("public") and `Replies above` (who is here) (gap 233).
- `PathSteps legend` (gap 234); a gallery's `bands: 'rules'` (gap 235); Prose's `newPageAt: 'end'` and "+ New page" in
  the button look (gap 236); a calendar's `head: 'end'` with `said`, by `layoutLook.monthHead` and `monthSaid` (gap 237).
- The demo's Running page, Stones, Mockups, "Window tabs as Mythwright's" and colours of one's own; the checks
  `drawertabs`, `windowtabs`, `linkedcells`, `columnlines`, `owncolours`, `booting`, `findoffers` and `cardrules`. The
  shots `row-under`, `card-comments`, `path-steps`, `page-list` and `notebook-month` taken again.

## 0.150.0 (2026-12-14)

A side inbox's search and Saved between its name and its lines (gap 199).

- `InboxLines seek`: a search box over the head's row as Mythwright's side panel's `.panel-seek`, 28 px at 12.5 px, 10 px
  in, its keys inside at its right until something is typed; the app narrows its lines.
- `InboxLines entry`: a line of the panel under it, as Mythwright's Saved (`.saved-entry`): its mark at 13 px, its words
  and its count, 4 by 6 px in.
- What is typed in the search is asked for: the lines follow it at once, though the pointer rests on the list.
- The demo's Side inbox has a third panel with both; `test/inboxside.mjs` measures them. The shots `inbox-side` and `switcher-foot` taken again.
- Fixed: 0.146.0's words beside a `Panel`'s title used the class of a `PanelLine`'s words, `mg-boxed-said`, and cut a list
  line's words to one line in the dim ink (the whole suite's `cardparts` failed on it). They are `mg-boxed-head-said`.
- `test/cardparts.mjs` waits for the fades the pointer left before its shot.

## 0.149.0 (2026-12-14)

Key caps on the font's own line, a label's weight, a tools tab's mark at 12 px (gaps 238, 239 and 245).

- A key cap's line is the font's own (`normal`), as Mythwright's `.key` has it by its `font`: 20 px tall, not 22.7 (gap
  238). The shot `launch-parts` taken again.
- `--mg-field-label-weight`: a field label's weight the app sets (a card type's at 600); unset, as it was (gap 239).
- A tools panel's tab's mark at 12 px, as Mythwright's pinned tabs draw a page kind's (gap 245). The shot `tools-docs`
  taken again.
- `test/launch.mjs` moves the pointer off the lines before it reads a bare line's ground: it rested on the first now and
  then.

## 0.148.0 (2026-12-14)

Pinned with what is no line of the tree, Pinned's menus, a ⋯ only where a line has a menu, a picker's lines (gaps 184,
211 and 214).

- `Outline pinnedOthers`: things pinned that are no line of the tree (a file, a page shown live), listed in Pinned after
  the tree's own and opened by `onOpen` (gap 184).
- Pinned's lines open the line's menu, with a ⋯ shown as each is pointed at (gap 214).
- `lineMenu` may be a function of the line: the menu each has, none where it answers none, so a ⋯ stands only where a
  line has a menu (gap 211).
- `Outline lineHeight`: its lines' height here alone, as a picker's 30 px (gap 214).
- The demo's Pinned lines; `test/pinnedlines.mjs` with the shot `pinned-lines`.

## 0.147.0 (2026-12-14)

Measures to Mythwright's: System's words and a checkbox, narrower options, Add emoji's edge, a theme's badge and acts
(gaps 270, 271, 280, 281, 282 and 283).

- `PropertyView look="system"` writes its words at 12 px on 17.4, as Mythwright's `label.row` (gap 280); a toggle may be
  a checkbox before its words (`grid.toggle(…, 'check')`), its line as tall as its words (gap 281). The shot
  `system-switches` taken again with a checkbox under the switches.
- `segmented-side` (12): the room either side of a Segmented option's words; Mythwright's pills have 10, each option
  4 px narrower (gaps 270 and 282).
- Add emoji and Remove in the grouped picker with an edge of one pixel, as Mythwright's buttons: 2 px narrower (gap 283).
  The shot `emoji-groups` taken again.
- A theme card's In use or Use it a badge at 11 px and 600, 2 by 8 px in on its accent, the card 116.2 px tall; the acts
  under it links a button tall (gap 271). The shot `theme-samples` taken again.

## 0.146.0 (2026-12-14)

A settings section's own marks, words beside a title, and a section of several panels (gaps 196, 197, 198 and 272;
decision 0150).

- `DialogSection.mark`: the app's own mark before a section's name on a settings page, a path or its drawing (gap 196).
- `DialogSection.said` and `Panel said`: words beside a title in the dim ink, taking the room, cut short on one line, as
  Mythwright's `.panel-head .muted` (gaps 197 and 272).
- `DialogSection.panels`: a section of several panels on the page look, each under its own head, 20 px apart (gap 198).
- The demo's Yard settings (Ctrl+Alt+Y opens it as a dialog); `test/yardsettings.mjs` with the shot `yard-settings`.

## 0.145.0 (2026-12-14)

Pages in frames of no origin, a box in full screen, a page in a message, a hand-back in the viewer, a place to drop
files and files told as they come (gaps 137, 138, 141, 186, 194 and 195; decision 0149).

- `PageFrame`: the app's page sandboxed with scripts and no origin, under a content policy the kit puts ahead of it
  (`framePolicy`, `framedPage`), as tall as it says up to `tallest` or filling its box, told what the app gives as
  `told` as it says it is ready (gap 137).
- `useFullScreen`, `FullBox` and `FullButton`: the same box in full screen, Exit full screen over its corner, Esc caught
  before a dialog takes it (gap 138).
- `ShownPage`: a page in place in a message as Mythwright's `.attached-view`, its foot at 12 px with the paper clip, the
  name, Open larger, Full screen, the app's acts and Save a copy; opened larger in the viewer's plain look (gap 186).
- A `Viewable` the app draws (`drawn`), as a hand-back's pictures and parts; no Save where it has no address (gap 141).
- `DropFiles` and `useFileDrop`: Mythwright's dashed place to drop, paste or choose files, 76.8 px at 361 px wide in grid
  iron (gap 194).
- `Composer onFiles`: told of files as they come, it answers the ones to take, at once or after its own question (gap 195).
- The demo's Framed pages; `test/framedpages.mjs` with the shot `framed-pages`; `test/framed.test.ts`.

## 0.144.0 (2026-12-14)

A page to the window's edge, an emoji added in the picker's place, and a menu at the half pixel (gap 227, the rest of
230 and 232; decision 0148).

- `dock-rim` (1): a group's border where it meets the window. At 0 a page runs to the window's top, right and foot as
  Mythwright's main does, and the line between two groups that meet is drawn by the first alone (gap 227).
- `EmojiPicker adding`: the app's form in the picker's place as Add emoji is pressed, Esc back, the one added found and
  first; an own emoji's `by` said at the foot and Remove in the count's place where the app says `mayRemove`
  (`onRemove`). `Reactions` hands them on (`pickerAdding`, `onRemoveEmoji`), and the composer's bar its picker's `look`,
  `onAdd`, `adding` and `onRemove` (the rest of gap 230).
- A menu is no longer placed at a whole pixel: it stands where what it opens under puts it, as CSS would (gap 232). A
  popover keeps to the whole pixel. The shots `menu-row` and `menu-people` taken again.
- `test/frame.mjs` measures the rim; `test/emojigroups.mjs` the form, the foot and Remove on the Small parts' third
  reactions.

## 0.143.0 (2026-12-14)

Add emoji as Mythwright's picker has it (part of gap 230).

- The grouped emoji picker's Add emoji 24 px tall at 12 px and 500, 8 px in (Mythwright's `.iconpick-add`); it was 26 px
  at 12.5 and 400. The picker turned into the form and back, the rest of 230, is left.
- `test/emojigroups.mjs` measures it.
- The demo's System switches is called Section switches: its name began with the System view's, and the palette
  offered it first now and then, which failed `test/system.mjs` once in the batch's whole suite.

## 0.142.0 (2026-12-14)

Tables of figures as Mythwright's plain lists (gaps 228 and 229).

- `FigureTable rowsAs="least"`: a row at least 32 px with what it holds in the middle and no room of its own, so a
  28 px value stands 2 px in, as Mythwright's tokens table (gap 228).
- `rowsAs="list"`: lines 28 px tall with no heads seen (still read out) and no rules, the first column taking the room
  and the rest 8 px apart, as its variables (gap 229).
- The demo's Plain rows; `test/plainrows.mjs` with the shot `plain-rows`.

## 0.141.0 (2026-12-14)

Comments in a narrow place, a file head's View and Edit, lines under a row, and System's switches (gaps 183, 200, 210
and 215; decisions 0146 and 0147).

- `CommentedProse layout="list"` and `listHeading`: the threads listed after the words under a rule and a heading at
  14 px, a line each 28 px of its quote at 13 on 18.2 and how many comments at 12 faint, the one opened held at the foot
  (gap 183).
- `PageHead beside` in the path look: what follows the name on its line before what is said, View and Edit as
  Mythwright's file head has them; the demo's at 24 in 30 with the gear at the right, the name 17.6 px down the head and
  the head 54 tall (gap 200).
- `TableView under` may give several lines, each on a line of its own and the row taller by each: an agent needing two
  keys (gap 210).
- `grid.toggle(…, hint, refused)`: a switch that may not be turned, faded, and why said after its words; `PropertyView
  look="system"`: the switch before its words at 13 px and 400 on a 24 px line (gap 215).
- The demo's Spec, narrow and System switches, and a fourth agent needing two keys; `test/commentedlist.mjs` and
  `test/systemswitches.mjs` with their shots, `test/filepage.mjs` and `test/needskey.mjs` measuring the rest.

## 0.140.0 (2026-12-14)

Themes to choose from, each drawn in its own colours (gaps 145 and 188, decision 0145).

- `ThemeSamples`: groups of theme cards as Mythwright's Settings lists them, at least 190 px wide and 12 apart, each in
  the kit's variables the app gives it (`colours`) whatever the page wears, a bar of its `dots` over its name, what it
  is and In use or Use it; a group under a heading at 12 px and 600; the app's `acts` under a card. A radiogroup with one
  stop of Tab, the arrows, Home and End along the cards, Enter or a press choosing.
- The demo's Themes; `test/themes.mjs` with the shot `theme-samples`.

## 0.139.0 (2026-12-14)

Whom a conversation is to, as Mythwright's To (gap 192, decision 0144).

- `TagBox look="people"`: the box 5 by 6 px in on the page's ground, chips 24 px tall at 12.5 px with a 20 px ×, and
  everyone who may be chosen listed under the box (no popover, scrolling past 132 px), each line 28 px at 13 px;
  `kinds` says what each is, faint at 11 px beside the name, and `none` what is said when nobody is left.
- The demo's Writing to; `test/writingto.mjs` with the shot `writing-to`.

## 0.138.0 (2026-12-14)

The sign-in's field, button and ways as Mythwright's (gap 204).

- `SignIn`'s fields as tall as `--mg-signin-field-height` says; Mythwright's looks say 13 px on 1.45 and 6 px in, 32.85 px.
- Its Sign in button 34 px whatever height a look gives a button (grid iron's 28 had won over it).
- `waysHeight`: the ways' choices that tall in a row 6 px taller, Mythwright's pills 24 in 30.
- `test/signin.mjs` measures them in grid iron. Mythwright's box stands lower than the client's only by what the client
  writes in it (its intro of three blocks); the kit's place is Mythwright's, `--bar` being 0 in a browser.

## 0.137.0 (2026-12-14)

A message's files as Mythwright's channels draw them (gap 203, decision 0143).

- `Attachments look="message"`: a picture drawn as itself, at most 320 by 220 px; any other file a chip 30 px tall at
  12.5 px with a paper clip, its name and its size faint, the app's acts beside it.
- `Viewer look="plain"` with `acts`: a dialog 620 px wide 12vh down, the file over a line of its name in bold, its size,
  the app's acts and Save a copy of it; `--mg-viewer-plain-width` and `--mg-viewer-top` place it.
- The demo's Message files; `test/messagefiles.mjs` with the shot `message-files`.

## 0.136.0 (2026-12-14)

One device acquired once, and each canvas's surface configured from it (moonglass-70, decision 0142, amending 0008).

- `acquireDevice(ask)`: the ladder climbed once for a `SharedDevice` with no canvas, its rung and reason as `acquire`
  says them; `configure(canvas, { alphaMode })` gives a canvas its device, premultiplied by default so what lies under
  it shows, and the same device again when asked again.
- A device's `unconfigure()` lets its canvas's surface go as it leaves sight, keeping what was made through it, and
  `configured()` says which; a pass into an unconfigured canvas is refused in a sentence.
- On WebGPU one GPUDevice serves every canvas: textures, targets and pipelines made once, a loss told by each. WebGL2
  and the 2D canvas open a context a canvas on the rung chosen.
- `acquire(canvas)` is unchanged to its callers: one canvas, configured opaque.
- The demo's `moonglassDemo.effects.layers`; `test/onedevice.mjs` on every rung.

## 0.135.0 (2026-12-14)

A thread's count under its message (gap 191).

- A message's `after`: a quiet line under it across the list, its words at 12 px in the faint ink and a rule after them
  to the edge, as a thread says how many replies follow what it is about.
- The demo's thread says it under its first message; `test/messages.mjs` measures it.

## 0.134.0 (2026-12-14)

The page's own ground, and quieter inks a look says (gaps 217 to 221, decision 0141).

- A dock group's `ground: 'page'`: the group of pages on `--mg-page-ground` where a look says one, a table's head and
  frozen columns in it too; its panels stay on the panel's ground (gap 217).
- `--mg-board-count-ink`, `--mg-head-ink` (a table's heads in words) and `--mg-board-card-edge` (gap 218);
  `--mg-outline-ink`, a side panel's line at rest, the words' ink pointed at, chosen or strong (gap 220);
  `--mg-code-ground`, code on a grey ground (gap 221). Mythwright's looks say each: the page's ground, the faint ink,
  the line's colour, dim and the third grey.
- A message's `nameInk`: its sayer's name in a colour the app says (gap 219); the demo's line bot in the info ink.
- The demo's `?ground=page`; `test/grounds.mjs` with the shot `page-ground`. Grid iron's shots take the quieter inks.

## 0.133.0 (2026-12-14)

Fields at a small panel's height, and headings in a select's list (gaps 187 and 189).

- `mg-fields-small` on what holds fields: boxes, selects, a tag box and a colour's swatch 28 px tall, their words at 12 px
  2 by 6 px in, as a small editor beside a list has them (gap 187).
- A `Choice`'s `group`: `Select`'s list headed where the group changes, the heading no choice, the keys and letters
  passing over it (gap 189).
- The demo's Small fields; `test/smallfields.mjs` with the shot `small-fields`.

## 0.132.0 (2026-12-14)

Quiet words as Mythwright says them (gaps 206, 207, 209 and 216).

- `Typing`'s `look="line"`: a line of its own 16 px tall whether or not anybody types, the words at 11.5 px in the dim
  ink after three dots swelling in turn, still with calm motion, at flat and where less motion is asked for (gap 206).
- `LogView`'s `emptyAs="title"`: nothing written said as a page says it is empty, bold at 14 px in the sans, centred
  48 px down (gap 207).
- `LookSettings`' `look="line"`: each name in small capitals at 11.5 px, 600, faint, 64 px wide beside its choices
  (under them where the room is narrow), the choices 24 px tall in a 30 px row (gaps 209 and 216).
- The demo's Quiet words; `test/quietwords.mjs` with the shot `quiet-words`.

## 0.131.0 (2026-12-14)

Glyphs another app's marks are drawn with (gaps 185, 190, 231 and 232).

- `Glyph`'s set: `clip`, `chevron-left` (a way back; `back` stays the transport's skip), `move`, `out`, `chat`, `cross`,
  `archive`, `bars`, `lock`, `shield`, `clock`, `stop`, `envelope`, `door`, `path` and `pipeline`; and kinds of things
  for a tab or a line: `activity`, `api`, `package`, `secret`, `layers`, `branch`, `repo`, `record`, `library`,
  `robot`, `person`, `key`, `home`, `folder`, `plug`, `eye`, `bolt`, `globe`, `graph`, `design`, `metrics`,
  `analytics`, `blueprint`, `diamond`, `type`, `news` and `council`. A glyph may have a filled part (`mg-icon-solid`).
- The drawings are plain values in `glyphpaths.ts`, `glyphDrawing(name)` saying what is drawn; `test/glyphs.test.ts`.
- `IconPicker`'s grid is no stop of Tab now that it scrolls in a column's picker; the shots `icon-picker` and
  `library-icons` taken again with the set's new glyphs.

## 0.130.0 (2026-12-14)

A month of only the weeks it touches (gap 201).

- `CalendarView`'s `weeks="touched"` and `TableViews`' `layoutLook.weeks`: four, five or six weeks as the month touches
  them (`monthDays(date, 'touched')`), each as tall as the room shares, as Mythwright's month.
- The demo's Notebook takes it; `test/notebook.mjs` counts December 2026's five weeks (its shot taken again).

## 0.129.0 (2026-12-14)

Parts of Mythwright's start screen, board and page list (gaps 142, 151, 161, 202, 212 and 213).

- `KeyCaps`: keys a cap a key, a thin `+` between, presses apart (`capsOf`); `mg-button-line bare`, a line with no ground
  until pointed at, 32 px tall, its name in `mg-button-line-name` (decision 0140).
- `Board` searched: a column's count says how many of how many (`countSaid`), the words found marked (`FoundWords`,
  `foundPieces`); an app's `face` is given the `query`.
- `SmallHeading`'s `class` and `part`.
- Prose's `newPageLook="button"`: New page a quiet button, 13 px, 28 tall (gap 202).
- A line's ⋯ `--mg-more-width`, 28 px in Mythwright's looks (gap 212); a row-look menu as wide as its lines from 168
  px (gap 213).
- The demos' Launch and Page list; `test/smalloptions.test.ts`, `test/launch.mjs` with the shot `launch-parts`,
  `test/pagelist.mjs` with the shot `page-list`; `test/sidelines.mjs` measures the ⋯ 28 by 22 (its shot taken again).

## 0.128.0 (2026-12-14)

Rows and a label a half pixel off the kit's own (what was left of gap 158).

- `rowHeight` (and so `useRowHeight` and `TableView`'s `rowHeight`) keeps a base that is not whole to a tenth of a pixel
  (33.2 px rows, as Mythwright's plain tables); a whole base is laid out in whole pixels as before (decision 0061).
- `--mg-field-label-size`: a field's label size where the app's are another (12.5 px), 12 as usual.
- The demo's Viewers; `test/halfpixel.mjs` with the shot `half-pixel`.

## 0.127.0 (2026-12-14)

A path of steps drawn (gap 169).

- `PathSteps`: where something has been, where it is and where it is expected to go, boxes down a line joined by arrows
  with the words of each turn, steps off the line beside their box or under it where narrow, one list of tabs whose
  chosen step opens the app's `opened` in place. Laid out by the core's `layPath`.
- The demo's Reading has a card's path; `test/stepspath.test.ts`, `test/pathsteps.mjs` with the shot `path-steps`.

## 0.126.0 (2026-12-14)

A gallery of the app's pictures (gap 139), and gap 140 found to agree.

- `Cards`' `cover` (the app's picture over each card, its edge dashed where it says), `coverHeight`, `line` (what the
  card says under it), `fixed` (each card `width` wide) and `roomTop`; `TableViews`' `layoutLook.card` takes them.
- Gap 140 needs nothing of the kit: the reading's `.live-top button.ghost` first finds the crumb in the live page's path
  (`button.ghost.link`, height auto, 14 px on 1.45: 20.3 px); its Reload is 28 px, as the kit's ghost button.
- The demo's Sketches; `test/sketches.mjs` with the shot `cover-cards`.

## 0.125.0 (2026-12-14)

What was said on a card as Mythwright draws it (gap 167).

- `Replies`' `look="card"`: the box to say something 64 px at 13 px with the app's `postBeside` at its left and a plain
  button (`postSaid`'s words); each comment boxed 6 by 9 px in on the raised ground, its face 18 px, the name bold and
  "said · the time" faint in an 11 px line, its words at 13 px; replies 12 px in by a 2 px rule, "replied" (`verb`);
  Reply under the thread at 12 px, 24 px in, opening its box there. Two deep, no count, no Mark.
- `after`: what the app draws under a reply's words, inside its box (its `Reactions`).
- The demo's Reading has a card's comments; `test/cardcomments.mjs` with the shot `card-comments`.

## 0.124.0 (2026-12-14)

A tab's marks in a tools row (gap 149).

- `ViewTabItem`'s `after` (a mark after the name, 12 px in the faint ink: a page pinned for everyone) and `count` (in the
  faint ink after the name: Pinned 2).
- The demo's Tools have a Pinned tab counted and the Spec marked before and after; `test/tools.mjs` measures them.

## 0.123.0 (2026-12-14)

What a card's peek holds as Mythwright draws it (gaps 168, 143 and 144).

- `PanelLine`'s `look="member"`: a line boxed on its own on the page's ground, 6 by 8 px in, what it says at 11.5 px
  in the faint ink, the next 4 px under it (a card's members, 47.5 px a line).
- A route's `headActs`: what the app draws in a side peek's head after the title (an article's Open in browser), whole,
  the title giving way.
- `Prose`'s `look="article"`: words at 13 px on 1.6 and 12 px apart, headings at 600 on 1.3, 18 px over and 8 under,
  the second level 18 px, the third 16, the fourth 15, no rule.
- The demo's Reading; `test/reading.mjs` with the shot `reading-peek`.

## 0.122.0 (2026-12-14)

An emoji picker in groups (gap 156; decision 0136).

- `EmojiPicker`'s `look="grouped"`: as Mythwright's, 320 px with its line and 10 px in, the box 32 px tall, cells sharing
  the row among eight (35.5 by 32), the app's own under Custom and the rest under Emoji, each head at 11.5 px and 600, the
  count of what is offered at the foot and the one Enter would choose named beside it. `onAdd` puts Add emoji at Custom's
  head, with "None yet: add the first." under it while there are none.
- `groupedStep`: the arrows in a grid of groups, keeping their column from one group into the next.
- `Reactions`' `pickerLook` and `onAddEmoji` hand them to its picker.
- The demo's Small parts have two lines of reactions; `test/emojigroups.mjs` with the shot `emoji-groups`.

## 0.121.0 (2026-12-14)

A table's rows as tall as what they hold (gaps 163, 178 and 158).

- `FigureTable`'s `rowsAs`: `fit`, a row 7 by 10 px in with its words at the top, as Mythwright's plain tables (a grant's
  row with its Withdraw 43 px); `middle`, 6 by 10 px in with its words in the middle, as its table of controls (a flag's
  row with its on and off 41 px). A fitted row's words wrap; a column's `whole` keeps its words on one line. The heads
  stand 6 by 10 px in on the page's ground.
- `Panel`'s `look="inset"`: 12 by 14 px in, its head, words and table 8 px apart, no rule under the head.
- `mg-button toggle`: a value turned by a press, at least 3.5em wide, on in the page's ground on the words' ink.
- The demo's Small parts have grants and flags; `test/figurerows.mjs` with the shot `rows-fit`.

## 0.120.0 (2026-12-14)

A graph's head and a table page's head as Mythwright's (gaps 171 and 170).

- `mg-button chip`: a small toggle in a head's row, as Mythwright's graph says a kind: 26 px tall, 10 px in, its words at
  12.5 px, faint while off and in the words' ink on the raised ground while on, its dot (`mg-chip-dot`) faded while off
  and its count (`mg-chip-count`) faint.
- `PageHead`'s `actionsAt="title"`: a compact head's tools beside its title, 8 px apart, each going under it alone where
  the row runs out of room. With `Segmented`'s `height={24}` (30 px) and 28 px boxes the head is 54 px, the canvas of a
  boxed graph under it 55 px down.
- Under a compact head the view tabs stand `--mg-page-tabs-room` under its last line (7 px, the kit's), and a row of
  `ViewTools` is `--mg-viewtools-least` tall at least; Mythwright's looks set 12 and 30, as its table head.
- The demo's Atlas wears them; `test/atlas.mjs` measures its head at a wide window, `test/notebook.mjs` the table head's
  room. The shots `graph-atlas` and `notebook-month` taken again.

## 0.119.0 (2026-12-14)

A menu's look, its marks and its head (gaps 150, 172, 164 and 165; decision 0135).

- A menu's `look`: `row` as Mythwright's row menu (4 px in, lines 28 px 8 px in, a heading at 12 px in the dim ink,
  words that wrap at 12 px on 1.35, the check at the end), `people` as its list of who takes part (a name in bold over
  what they are at 12 px, 49.2 px a line) and `column` as its column menu (252 px, 6 px in, lines 30 px with faint
  marks). A menu with no look draws as before.
- An item's `mark`, a glyph before its words, every item of the menu keeping its room; a menu's `initials` for its
  faces; a menu's `head`, the thing it is opened on: its mark, its name in a box that renames it with a refusal said
  under it, and what it is for in a box under that, Shift+Tab going up into them from the lines.
- `TableViews`' `columnMenu`: a column's menu in the `column` look headed by the column, opened by a press on its head.
- Glyphs for a menu's marks: `pencil`, `bin`, `moon`, `sun`, `sort-up`, `sort-down`, `sigma`, `freeze`, `left`,
  `right`, `hide` and `group`. `IconButton`'s `disabled`: a sentence why it cannot be pressed, said by its tip.
- A menu opened again while the last is still leaving is a list of its own and takes the keyboard (it kept the last
  one's, and the keyboard stayed on what opened it).
- The demo's Menus; `test/menulooks.mjs` with the shots `menu-row`, `menu-people` and `menu-column`.

## 0.118.0 (2026-12-14)

A field's label in small capitals (gap 162).

- `Field`'s `look="caps"`: its label at 11 px in capitals 0.05em apart, in the faint ink, 4 px over its box, as
  Mythwright's forms label one (its give-a-grant form).
- The demo's Small parts have two such fields; `test/capsfield.mjs` with the shot `field-caps`.

## 0.117.0 (2026-12-14)

A two-way choice of its own height (gap 160).

- `Segmented`'s `height`: this one's options that many pixels tall over the `segmented-height` token, the box 6 px
  taller, as Mythwright's For me and For everyone (26 in 32).
- The demo's Small parts have the choice; `test/pair.mjs` with the shot `choice-pair`. `test/needskey.mjs` lets the
  keyboard the view gives settle and go before its picture, which the choice above the list had made race.

## 0.116.0 (2026-12-14)

A line under one row, and a state said as words (gaps 134 and 135).

- `TableView`'s `under`: a line of the app's across one row, under its cells, asked by the row's index; the row is
  taller by the line as one drawn measures, so the list is still laid out by arithmetic. Its words at 12.5 px, 6 px
  under them, its buttons 24 px tall, as Mythwright's agents list says Needs a key.
- `Badge`'s `look="words"`: a state in its tone's ink at 12.5 px and 600, with no ground or dot.
- The demo's Small parts list three agents, one needing a key; `test/needskey.mjs` with the shot `row-under`.

## 0.115.0 (2026-12-14)

The leaving question in an app's words (gap 136; decision 0134).

- `app.places.leavingWords`: the question's title, words and answers as functions of what has the changes and why it
  is asked (`close` as its tab closes, `go` as something is opened in its place), each the kit's own where the app gives
  none; `look: 'plain'` asks in a plain dialog 420 px wide with no bar, the words in the muted ink, Save the primary.
- `Asking.why` says which it is.
- The demo's Dealers ask in Mythwright's words once "Leaving: ask in the app's words" is run from the palette;
  `test/leaving.mjs` with the shot `leaving-plain`.

## 0.114.0 (2026-12-14)

A tile on the panel's ground (gap 157).

- `StatTile`'s `look="tile"` takes `ground="panel"`: the panel's ground with a line round it, as Mythwright's
  Measurements draws its tiles (a 13 px label, the figure at 22 px and 650 in the sans, 99.6 px tall).
- The demo's Small parts, from the palette, a page of small parts each pictured alone; `test/tiles.mjs` with the shot
  `tiles-panel`.

## 0.113.0 (2026-12-14)

A line's ⋯, and an outline's line menu (gaps 166 and 173; decision 0133).

- `IconButton`'s `look="more"`: a line's ⋯ 22 px in the muted ink with round bold dots and no tip, in its line's room
  but seen only as the row or line holding it (a table's row, an outline's line, or what says `data-more-row`) is
  pointed at or holds the keyboard, and always where nothing can point; `skip` leaves a button out of Tab's order.
- `Outline`'s `lineMenu`: a registered menu each thing's line opens, its context the line's id, from a ⋯ at the line's
  end 8 px in from the panel's edge, by a right press and by Shift+F10 on the line.
- The demo's Side lines, from the palette; `test/sidelines.mjs` with the shot `line-more`.

## 0.112.0 (2026-12-14)

A property grid as a settings section's lines (gap 177; decision 0132).

- `PropertyView`'s `look="setting"`: each row its label in the words' ink at 12 px and 600, growing, and its control at
  the line's end; a switch 30 by 18 px with a 14 px knob, on in the words' ink with the ground's knob, off on the look's
  `--mg-switch-off` with a strong line round it, never the accent. The default grid is as it was.
- Mythwright's looks set `--mg-switch-off` to each theme's third grey.
- The demo's Line settings, from the palette; `test/linesettings.mjs` with the shot `switch-setting`.

## 0.111.1 (2026-12-14)

A fault of 0.106.0 mended: Ctrl+F gave a `CodeView`'s search field the keyboard a frame later, so letters typed at once
went to the page's keys (in the demo, `h` chose the pan tool, which `test/changes.mjs` caught two runs in three). The
field takes the keyboard at once where it is drawn, and a page's search (`look="page"`) as it is drawn.

## 0.111.0 (2026-12-14)

A gallery's cards and a month placed by a moment, as Mythwright's table layouts (gaps 175 and 176; decision 0131).

- `TableViews`' `layoutLook`: `choices: false` leaves Titled by and Placed by out of the bar, `spans: false` leaves
  the calendar a month with no Month, Week and Day, `card` a gallery card's least height and width and the room round
  the cards and between them (`Cards`' `least`, `width`, `room`, `gap`).
- A calendar places a row by a moment (a `time` field: milliseconds or a time written ISO's way) on the day it is
  here, as by a date written as words; a time field is offered to Placed by and taken by `dateField` where there is no
  date. A row placed by a moment is not moved by a drag. `dayOf` in `core/layouts.ts`.
- Mythwright's looks: a card 12 px in with the line's edge; a month's name at 15 px and its dates
  at 11.5 px in the words' letters (`--mg-card-pad`, `--mg-card-edge` (and `--mg-card-ground` for a look of one's own), `--mg-month-name-size`,
  `--mg-month-date-size`, `--mg-month-date-family`).
- The demo's Notebook, from the palette; `test/notebook.mjs` with the shot `notebook-month`.

## 0.110.0 (2026-12-14)

The palette, the search, the keys' sheet, a dialog's place and a toast as Mythwright's looks draw them (gaps 152,
153, 180 and 181; decision 0130).

- Each overlay's measures are variables with the kit's values as their defaults: `--mg-overlay-top`,
  `--mg-palette-width`, `--mg-palette-field-pad`, `--mg-palette-field-rule`, `--mg-palette-line-pad` and `-least`,
  `--mg-search-line-pad` and `-least`, `--mg-sheet-width`, `--mg-sheet-title-size` and `-weight`,
  `--mg-sheet-group-size`, `-room`, `-spacing` and `-top`, `--mg-sheet-row-least`, `--mg-dialog-lift`,
  `--mg-toast-width`, `-pad` and `-mark`, `--mg-toasts-right` and `-bottom`.
- Mythwright's looks (grid iron, rosé pine, tokyo midnight) set them as its client draws them: a dialog 12vh from the
  top unless too tall for it; the palette and the search 780 px wide, the field 43.75 px with no line of its own, a
  command 36 px and a found thing 38; the keys' sheet 620 px, its title at 13 px, a group at 11 px, a key's line 32 px;
  a toast 380 px wide, 9 by 12 px in, 40 px from the right and 60 from the foot.
- `test/overlays.mjs` with the shot `overlays-palette`.

## 0.109.0 (2026-12-14)

The workspace switcher at a side panel's foot, and a menu's own width (gap 179; decision 0129).

- `WorkspaceSwitcher look="foot"`: as wide as its room and 36 px tall, 3 by 8 px in (6 at its left), the name at 14 px
  and 600 on 1.3, the tile 22 px on the raised grey with its letters dim at 12 px.
- `MenuSpec.width`: a menu drawn at a width of its own (Mythwright's workspace menu is 256 px, a column's 320).
- The demo's Side inbox has a panel's foot; `test/switcherfoot.mjs` with the shot `switcher-foot`; the shot
  `inbox-side` taken again with the foot.

## 0.108.0 (2026-12-14)

Inbox lines as Mythwright's side panel draws its inbox and Saved (gaps 154 and 174; decision 0128).

- `InboxLines look="side"`: a line 7 px over and under and 16 px in, its title (500, 700 unread) and when (11.5 px,
  faint) on its first row at 12.5 px, what was said under them at 12.5 px on 1.35 on two lines at most, the round
  unread dot at its left, the list 6 px in; a line's `where` faint under its words.
- `title`, `back` and `titleEnd`: the panel's name at 14 px and 700 over the lines, a way back (‹) before it; `said`
  and `all`: what waits said at 12 px with a button for all of it, 26 px tall.
- `InboxLine.where`. The demo's Side inbox, from the palette; `test/inboxside.mjs` with the shot `inbox-side`.

## 0.107.0 (2026-12-14)

A settings page as Mythwright's System page (gap 155; decision 0127).

- `addSettingsPage`'s `look: 'page'`: the page's title at 20 px over a list 200 px wide and the chosen section 24 px
  beside it; a line 4 by 8 px in and 28.8 px tall with its 14 px glyph, the chosen one bold on the raised grey; a
  group's heading at 11.5 px, 14 px under the group before it; the section boxed under a head of its title at 15 px,
  its action at the right a button 28 px tall. `title` names the page where the dialog's own title would not.
- The demo's System, from the palette; `test/system.mjs` with the shot `system-page`.

## 0.106.0 (2026-12-14)

A file's head and its text filling the page (gap 159; decision 0126).

- `PageHead look="path"`: where it is and the title at its end on one line at the path's size (`page-path-size`, 15 px),
  each step a link underlined in the strong line's ink with " / " between, the title at 650, what is said beside it on its
  baseline at 13 px in the faint ink, the body the app's to fill. Measured as Mythwright's file head.
- `CodeView look="page"`: a file filling its page as Mythwright's editor draws it, no box or bar, 12.5 px on 1.55 with
  4 px over the first line, the numbers ruled off at their right and the words 6 px from the rule; the search floats at
  the top right once Ctrl+F asks for it, Esc clearing it and Esc again taking it away.
- The demo's Project file, from the palette; `test/filepage.mjs` with the shot `file-page`.

## 0.105.0 (2026-12-14)

The templates' gallery checked beside each template's own page at its three widths (decision 0125).

- `thumbnailSvg` draws a template's frame and groups by the frame's own measures at 1440 by 900 (the bar 48 px, the
  options' bar, the tools' rail, groups 8 px apart, each split as the workbench lays it): each group where the page
  draws it, to the pixel.
- A part of a split sized in pixels gives way where the window is narrower than the parts sized so (`flexOf`), and the
  workbench may be narrower than its parts: a template's page at 800 and 420 px stays inside the window, where the
  video editor's and the image editor's ran past it.
- The gallery's cards of a row are as tall as each other.
- `test/gallery.mjs` with the shot `templates-gallery-two`; the shot `templates-gallery` taken again.

## 0.104.0 (2026-12-14)

A simulation's own model and stage, handed in by code (the Simulation template's step 2; decision 0124).

- `mountTemplate` takes `code`, handed to a template's parts as `kit.code`; `scripts/template.mjs --code module.ts`
  bundles a module's default export into the one file.
- The `simulation` template plays an app's own `{ model, stage }`, each checked first (`codeOf`, `modelProblems`,
  `stageProblems`): a step that changes its state, a measure that is no number or a seed that plays otherwise is said in
  a sentence, and the sample played instead. The measures charted are those the model has.
- A stage `{ kind: '2d', draw(context, state, view) }` is drawn on a canvas at the stage's size and pixel ratio, only as
  the step, the size or the look changes, in the look's colours (`SimLook`, `lookOf`); `{ kind: 'mounted', mount }` is
  told each state; `says(state)` puts it in words. The three module's `simIn3d` makes one of a three scene.
- `examples/simulation/`: the wood, a field of trees, fire and lightning, on a 2D stage and with `?stage=3d` as a three
  scene, served at `/examples/simulation/`.
- `test/simcode.test.ts`, `test/simwood.mjs` with the shot `template-simulation-wood`, and `test/sandboxed.mjs` running
  the wood exported with `--code`.

## 0.103.0 (2026-12-14)

A design token's value drawn by its kind (gap 130; decision 0123).

- `TokenValue`: a colour's swatch, a length's bar, a radius's corner, a family and a weight in themselves, a type
  style's sample over what it comes to, a shadow, a curve, each beside its words in the monospace at 12 px; a reference
  a chip naming the token; a button where the app writes it in place (`onPress`). Measured as Mythwright's tokens table.
- `core/tokenshown.ts`: `curveOf`, `curvePath`, `barWidth`, `TOKEN_KINDS`.
- The demo's Design tokens, from the palette; `test/tokenshown.test.ts`, `test/designtokens.mjs` with the shot
  `token-values`.

## 0.102.0 (2026-12-14)

A list's lines, a small heading, a link a button tall, and a file's own acts (gaps 131 to 133; decision 0122).

- `PanelLine look="list"`: Mythwright's settings list line, 54 px for a line of two (8 px over and under, what it says
  at 12.5 px, 1 px under the name); a type's mark goes in `badge`.
- `SmallHeading`: a part's heading in capitals at 650, 11 px or `size`, in the faint ink (Mythwright's Times at 13).
- `mg-button link`: a button drawn as a link, as tall as a button; a release's column of one card is 48.8 px.
- `Attachments` takes `acts` (the app's acts beside a file, Add to project…), `note` (where it is kept, under its name)
  and `onOpen` (opened the app's way, the viewer kept shut).
- The demo's Card parts, from the palette; `test/cardparts.mjs` with the shot `card-parts`.

## 0.101.0 (2026-12-14)

The Simulation template (moonglass-17; decision 0121).

- `simulation`, the fifth editor template: a player for a model of the simulation contract (`meta`, `init(params,
  seed)`, `step(state)`, `measures(state)`): the stage with the step it is at and the transport under it (Space, `.`
  and `,`, `[` and `]`, Home, End), the parameters and seed in the kit's `Inspector` (a value that does not fit refused
  in a sentence, a change beginning the run again, N another seed), the measures as figures over a `Plot`; a step back
  or a seek replays from the start to the same measures; with `word`, a host's page plays it by its messages.
- `core/simulation.ts`: the contract's types, `begin`, `stepped`, `seekRun`, `replays`, `paramsOf`, `paramRefusal`,
  `paramRead` and `drawn` (a seeded random number); `core/simqueue.ts`, the sample station.
- `test/simulation.test.ts`, `test/simulation.mjs` (shots `template-simulation` and its flat one), `test/sandboxed.mjs`,
  the gallery with five; `scripts/template.mjs` exports it.

## 0.100.0 (2026-12-14)

A design canvas's frame with its board across the whole frame (gap 129; decision 0120).

- `CanvasFrame` takes `whole`: no layers column and no side, the board spanning the frame under its bar, as
  Mythwright's design Library and Site; at a phone's width it fills what the bar leaves.
- The demo's Design library, from the palette; `test/designwhole.mjs` with the shot `canvas-whole`.

## 0.99.0 (2026-12-14)

A tone's mark on its own and a choice of the nine tones, as Mythwright's card types (gap 128; decision 0119).

- `ToneMark`: a tone as a 16 px ring with a dot in it, in its colour. `ToneChoice`: the nine tones as round swatches of
  22 px, 6 px apart, the chosen ringed in the text's ink, a radio group the arrows, Home and End choose in.
- `TONE_NAMES` and `toneStep` in `core/tone.ts`.
- The demo's Tools has the board's card types on its Board tab; `test/tones.mjs` with the shot `tone-choice`.

## 0.98.0 (2026-12-14)

A tools panel's row of tabs and a channel's Docs drawn as Mythwright's (gaps 125 to 127; decision 0118).

- `ViewTabs` takes `look="tools"` (the row beside a channel: 14 px under the top, 10 px in, the tabs as tall as the
  row), `start` (the » that folds it), `onDrop` with a tab's `drop` (a 16 px × on the tab shown and one pointed at, and
  Delete) and turns a row too narrow along with the wheel; each tab says `data-tab`.
- `Outline` takes `sections="group"` (a group's head as the Docs': a boxed fold 26 px tall pressed anywhere, the name in
  11 px capitals on 15.95, the count after it, `endOf` at its right; groups 10 px apart, lines 4) and `two="plain"` (a
  two-row line of 38.5 px, 13 on 16.9 over 12 on 15.6). `mg-button small` is a 26 px quiet button.
- The demo's Tools, from the palette; `test/tools.mjs` with the shot `tools-docs`.

## 0.97.0 (2026-12-14)

A column's icon and a page's icon changed where they stand, as Mythwright's (gaps 123 and 124; decision 0117).

- `TableViews` takes `columnLines(field, head)`: the app's lines at the top of a column's menu (Choose icon…), given the
  column's head for the picker to open under; the head draws the table's `headIcon` in place of its kind's mark.
- `Outline` takes `onIcon(node, button)`, `iconChanges` and `iconOpen`: a line's icon a button of its own, 14 by 20 px
  and 7 px before its name, opening the app's picker under it with the line neither opened nor carried; `i` on a line
  does the same.
- The demo's Library, from the palette; `test/library.mjs` with the shot `library-icons`.

## 0.96.0 (2026-12-14)

The icon picker's find box as tall as Mythwright's whatever the look (gap 122).

- `.mg-iconpick-find` is 32 px tall where a look gives the kit's boxes another height (`--mg-input-height`, the
  client's 32.8); `test/icons.mjs` holds it.

## 0.95.0 (2026-12-14)

The content editor template (moonglass-16; decision 0116).

- `content-editor`, the fourth editor template: banners, messages and switches as items of fields, listed by kind; the
  page previewed as drafted or as live, what the draft changes marked; the chosen item's fields in the kit's
  `Inspector look="details"`, a wrong value refused in a sentence; the changes field by field, asked to be approved,
  approved or sent back by the approver the app names, and published only once approved (one written after that is
  asked again); undo, discard and what was published. Its options: `items`, `kinds`, `audiences`, `approval`,
  `approvers`, `page`, `now`.
- The rules are plain values in `src/core/content.ts`, publishing an app's `ContentSource`; in a prototype a stand-in
  makes the draft live and the first approver stands in for the app's.
- `Inspector`: a value the app takes is what its box says, so its answer coming back a frame later no longer writes
  over keys typed meanwhile.
- `test/content.test.ts`; `test/templates.mjs` (the shots `template-content-editor` and its flat one) and
  `test/sandboxed.mjs` hold it; `scripts/template.mjs content-editor` exports it.

## 0.94.0 (2026-12-14)

A value in a details list as tall as Mythwright's (gap 121).

- `Inspector look="details"`: a value is 22 px tall at least and as tall as its words at 1.45 with 2 px over and under
  them and its 1 px edge, 25.6 px at 13.5 px, as Mythwright's `.doc-prop-value`; written in, its box is as tall.
  `test/records.mjs` holds it (the shot `record-details` taken again).

## 0.93.0 (2026-12-14)

An inspector's own fields over its parts, under no heading (gap 120; decision 0115).

- An `InspectPart`'s `title` is optional: with none, no heading and no rule over it, as Mythwright's inspector stands a
  node's Name and Text before Size.
- A part's fields may hold a line of words, `{ id, line }`, in the faint ink 4 px over what follows (a node's kind and
  id).
- The demo's Design says the box's Name, its kind and id, and a text's Text first; `test/designside.mjs` holds them
  (its shot `canvas-frame`, and `design.mjs`'s `canvas-marks`, taken again).

## 0.92.0 (2026-12-14)

A dialog drawn as Mythwright's small ones, a box of pills put in order, and lines that open what they name (gap 119;
decision 0114).

- `Dialog look="plain"`: no head bar or close button, the title over the words, 22 px in and 14 px between its parts,
  the footer the last of them, 420 px wide unless `width` says.
- `PillBox`: the chosen as tags in their order (21 px, 12.5 px, a 14 px ×) in a box 36 px tall at least; typed into,
  the options under it (rows of 29 px, a quiet line over them), a word that is none offered to be made (`makes`), an
  option moved by its 12 px grip or Alt and an arrow (`ordered`), Backspace letting the last go, Esc closing the
  options; every change the app's, a refusal said under it. The plain values in `src/core/pillbox.ts`.
- `mg-button-line` in an `mg-button-lines` list: a quiet button as wide as its list, 4 by 8 px in, 28.85 px tall with
  one line of words (System's Version).
- The demo's Columns (from the palette); `test/columns.mjs` with the shot `pill-box`.

## 0.91.0 (2026-12-14)

A record's properties as Mythwright's details list, and a row's Open in its first cell (gap 118; decision 0113).

- `Inspector look="details"`: no title or headings, a 96 px column of labels at 12 px beside values at 13.5 px on lines
  22 px tall, 8 px apart; a value is words starting 6 px out, a box only while it is written in. A field's `fixed` says
  it as words, never written: the stamps.
- A table's `openButton` (`Open`): a button in each row's first cell, 22 px tall 6 px from the cell's right and top,
  shown as the row is pointed at, opening the row as `onOpen` does.
- The demo's Records (from the palette); `test/records.mjs` with the shot `record-details`.

## 0.90.0 (2026-12-14)

An icon picker, and a page's icon over its title, as Mythwright's (gap 112; decision 0112).

- `IconPicker`: the app's icons found by every word typed, in cells 32 px tall 2 px apart filling a row of a 320 by
  366 px panel (40 px cells under a finger), the foot naming the one marked; ↑ ↓ from the box, ← → Home End once moved,
  Enter, Esc, Tab round. With `emoji`, Emoji and Icons tabs with Remove, the app's own emoji under Custom at 22 px, and
  the tints on Icons as 18 px round swatches (`ICON_TINTS`, the kit's nine tones). What is chosen is the field's string
  (`book:blue`, an emoji, `:name:`), read back by `pageIconOf`.
- `PageIconHead`: a page's icon in a 64 px square over its title, drawn at 52, or Add icon shown as the head is pointed
  at; `IconFace` draws an icon field at any size; `GLYPH_NAMES` lists the kit's glyphs.
- A tag tone's colour is shared by the pills, the swatches and an icon drawn in a tint.
- The demo's Icons (from the palette); `test/icons.mjs` with the shot `icon-picker`.

## 0.89.0 (2026-12-14)

Five parts drawn as Mythwright's (gaps 113 to 117; decision 0110).

- 113: `Panel look="part"` and `count`: About's panels, 14 by 16 px in, the title at 14 px with what it counts beside it.
- 114: an `OutlineNode`'s `said` makes a line of two rows (46.7 px, the name at 13 px on 17.55 and 600 over quiet words
  at 12 px on one line), its `dot` a 7 px dot at the end (`good` or `off`); `Outline`'s `endOf` puts the app's thing
  there (an Install button), its presses its own.
- 115: `DocumentPage`: a page laid as a document that is not Markdown, on the published page's ground and column (720
  px), its title at 32 px on 40 with what the app puts beside it, its words at 16 on 26.88.
- 116: `StatTile look="tile"` and `onOpen`: a project's tile, 12 by 14 px in, the figure at 22 px and 650, 99.6 px with
  three lines.
- 117: `SettingsLines look="rows"`: the words over what they mean at 12.5 px, the switch at the right, 39 px a row, 9 px
  over and under with a line between.
- The demo's Packages (from the palette); `test/packages.mjs` with the shot `packages-parts`.

## 0.88.0 (2026-12-14)

An outline line's room at its left is the stylesheet's (moonglass-20, ArgoFab's ask).

- An `Outline` line says only its level (`--mg-outline-depth`); its left padding is written in `outline.css` from the
  tokens `outline-in` (6 px) and `outline-step` (16 px), and a guide's or joint's place the same way
  (`--mg-outline-at`). An app's own rule for a line's padding now wins with no `!important`. The measures are unchanged.
- `test/outline.mjs` holds a step changed by its token and an app's rule winning.

## 0.87.0 (2026-12-14)

The bar's menus and link box, a block's menu's lines, and the faces at a page's head (road step 9, gap 110; decision
0109).

- `FormatBar` (now `src/preact/formatbar.tsx`): a tool's `menu` opens under the bar as Mythwright's (at least 170 px, 4 px
  in, lines 28 px with a 20 px swatch, a heading at 11 px in capitals), or over it where there is no room; a line is
  `onTool(tool, line)`; ↓ or Enter opens it on what is checked, Esc back to the tool. `link`, `onLink`, `onLinkPutAway`:
  the box asking where a link leads, under the tools.
- The palette by name: `WORD_INKS`, `inkSaid`, `wordInkOf`, `inkMenu`, `InkFace`, the classes `mg-ink`, `mg-ink-face` and
  `mg-ink-swatch`; `TURN_INTO`, `turnMenu`, `barMenuAt`; `BarMenu`, `BarMenuLine`, `InkSide`, `WordInk`.
- `blockMenuItems` and `BLOCK_TURNS`: a block's menu's lines as Mythwright's, for the kit's menu.
- `LiveFaces` and `LiveFace`: everybody else at a page's head, 26 px faces each 6 px over the next, an agent's square.
- 0.84.0's parts held to gap 110's measures: the handle, the drop line, the `/` menu and the carets are as it says.
- The demo's Writer: its bar's colours, Turn into and Link, the grip's menu, faces at its head; `test/barmenus.mjs` with
  the shot `bar-menus`; `writer.mjs`'s shot `block-menu` with the head.

## 0.86.0 (2026-12-14)

A design canvas's frame, layers and inspector (road step 10, gap 111; decision 0108).

- `CanvasFrame`: Mythwright's Design page's frame, a bar 44 px tall (title, the app's middle and end) over the layers
  (10 to 14 rem), the board and the side (13 to 17 rem); one under another, the board first, at a phone's width.
- `LayersTree`: frames and nodes from `LayerNode`s, lines 28 px tall at 12 px, a level 10 px in, the chosen on bg3; ↑ ↓
  Home End along the lines, Enter or a press choosing, Shift adding. `layersInOrder`, `layerStep`.
- `Inspector`: parts of fields (`InspectPart`, `InspectField`) as Mythwright's, a label 4.6 rem wide beside a 26 px box,
  pairs 8 px apart, a colour's swatch, a suffix, a choice beside a box, offers as a datalist, an override marked in
  `--mg-overridden` with its Reset; written as left or by Enter, Esc putting back, a refusal the app's sentence under the
  field with the words kept. `fieldWrites`.
- `InsertTiles`: tiles at least 62 px wide, a 22 px mark over a name at 11 px.
- The demo's Design stands in the frame, its layers, Insert and inspector working; `test/designside.mjs` with the shot
  `canvas-frame`; `test/design.mjs` at 1920 by 1080.

## 0.85.0 (2026-12-14)

A design canvas's marks, and snapping (road step 10's first part; decision 0107).

- Mythwright's `snapping.ts` in the core, with its cases: `snapped` (what moves brought onto the edges and middles near
  it, with the guides where they met), `gaps` (the room to the nearest neighbour each side), `placeAmong`. Beside them
  `SNAP` and `snapWithin` (six pixels on the screen at any zoom), `resizedFrom` and `HANDLES`, `dropLine`, `shiftBox`,
  `shiftGuides`, `shiftGaps`; the types as `SnapBox`, `SnapGuide`, `SnapGap`, `SnapMoving`, `SnapHandle`.
- `CanvasMarks`: Mythwright's Design page's marks on a board's plane, one size on the screen at any zoom: a 1 px ring
  on what is pointed at, a 1.5 px ring on what is selected with its name over it (11 px, 1 by 4 px in) and eight 8 px
  handles told to the app, 1 px guides, gaps dashed with their size at 10 px, the line where something carried lands.
  The tokens `--mg-pick`, `--mg-snap` and `--mg-marks-ink`, Mythwright's colours in every look.
- The demo's Design (from the palette): a Card whose boxes snap as they are carried or resized, a Row whose boxes land
  at a line, the arrows, Esc, and 100% or 200%; `test/design.mjs` with the shot `canvas-marks`.

## 0.84.0 (2026-12-14)

A block editor's parts, for the app's own editor (road step 9; decision 0106).

- `BlockMenu`: the `/` menu as Mythwright's page editor draws it (264 px wide, at most 320 tall, 4 px in, lines 6 by 9 px
  in with a name at 600 and faint words at 12, the chosen one lit), under the caret's line or over it; the words typed
  find blocks; ↑ ↓ Home End, Enter or Tab, Esc, heard before the editor's keys; a line lit as the pointer moves.
- `FormatBar`: the bar over chosen words (2 px in, 28 px tools, a 16 px rule between groups, 6 px over the words), a
  tool pressed where the words wear it, pressed without taking the caret; Alt+F10 into it, ← → along, Esc back and away.
- `BlockHandle`: a `+` (22 by 24) and a grip (18 by 24) at the left of the block pointed at or the caret's, 6 px clear of
  the words at the middle of its first line; `+` adds a block under it; the grip carried moves it with a 3 px line where
  it lands, pressed opens the app's menu; Alt and ↑ or ↓ on it moves it a place.
- `LiveCarets`: each other writer's caret, 2 px in their colour with a flag naming them (600, 10.5 px), and their
  chosen words tinted 26% of it.
- `BLOCK_OFFERS`, `blocksMatching`, `slashAsked`, `atCaret`, `overWords`, `blockAtY`, `landingAt`, `dropLineAt`,
  `landedIndex`, `boxWithin`, `BlockOffer`, `Boxed`, `BlockSpan`, `BarTool`, `HandleBlock`, `OtherWriter`.
- The demo's Writer (from the palette), a plain editable page standing in for an app's editor; `test/writer.mjs` with
  the shot `block-menu`.

## 0.83.0 (2026-12-14)

Send lit while nothing is written, and a column of times (gaps 108 and 109; decision 0105).

- A composer's bar draws Send in the accent while nothing is written, dimmed to 0.4, as Mythwright's; the token
  `send-idle` (`accent`, `dim`) gives the app the choice.
- A field's kind `time`: a moment shown as how long ago (`5m ago`, `3d ago`) in the dim ink on one line, exactly when on
  pointing (`29 Nov 2026, 10:07 PM MST`, in the field's `clock` or the browser's), a clock for its head's icon, never
  edited, sorted by the moment. `since`, `exactly`, `timeSaidIn`, `momentOf`, `ReaderClock`.
- The demo's Rules lists the orders kept newest first by Created; `test/rules.mjs` and `test/composerbar.mjs` hold both.

## 0.82.0 (2026-12-13)

A filter builder of rules joined by and or or, in groups (gap 105; decision 0104).

- `FilterBuilder`: measured as Mythwright's (lines 6 px apart, Where and the join in a 64 px column at 12.5 px, the
  join's box 26 px, a 26 px button to remove a line, a group inside boxed 8 px in on the raised ground), three deep at
  most; Add a filter rule, Add a filter group joined the other way; the keys in a line added, and on the line in the
  place of one removed. Every change hands the app the whole group again.
- `RuleBoxes`: a field, how it is held and a value; a way that takes none leaves its box out; why what was typed comes to
  no rule said under them in the error ink.
- `RuleClause`, `RuleGroup`, `RuleJoin`, `ThreeBoxes`, `RuleOp`, `isRuleGroup`, `ruleGroup`, `ruleJoinOf`,
  `rulePartsOf`, `rulesOf`, `groupDepth`, `rulesHoldOf`, `rulesHold`, `mapRules`, `keptRules`, `rulesTopOf`,
  `rulesListOf`, `groupSaid`, `RULE_DEPTH`.
- The demo's Rules (from the palette); `test/rules.mjs` with the shot `filter-builder`.

## 0.81.0 (2026-12-13)

Replies drawn as a tree (gap 106; decision 0103).

- `Replies`: each reply under the one it answers, measured as Mythwright's page discussion (a step in of 27 px with a
  line at its left, replies 10 px apart, the head at 13 px and the time at 12, the words at 14 on a line of 21, Reply
  and Mark as the answer 24 px tall), no deeper than eight; what answered the page over the replies and marked where it
  stands; how many replies; a box to say something on the page and one under a reply by Reply, Enter or r; a refusal
  said under its box with the words kept.
- A chain longer than five starts folded past its third reply, saying how many are under the fold, never where it would
  hide the answer or the reply the page was opened at (`asked`, brought into view once).
- The keys along the tree: ↑ ↓ Home End, ← to the reply answered, → into what answers it, Esc out of a box.
- `Reply`, `ReplyNode`, `replyTree`, `foldedAtFirst`, `drawnOrder`, `chainTo`, `answerOf`, `repliesUnder`,
  `moreReplies`, `repliesSaid`, `REPLY_DEPTH`, `LONG_CHAIN`, `FOLDED_PAST`.
- The demo's Discussion (from the palette); `test/discussion.mjs` with the shot `reply-tree`.

## 0.80.0 (2026-12-13)

A choice's options as Mythwright's, and a settings line chosen by a box (gaps 104 and 107; decision 0102).

- `OptionsList`: a row an option, measured as Mythwright's Edit properties (29 px rows, a 20 px grip, 24 px buttons, a
  26 px box to add): the tag in its colour, moved by a drag of its grip or Alt and an arrow on it, renamed (Enter, Esc),
  its colour and what it means from a swatch beside it, removed, added from the foot. Every change the app's to answer;
  a refusal said under the list in the error ink.
- `ChoiceOption`, `OptionColour` (the app's names for the kit's nine tones, `TONE_COLOURS` where none are given),
  `optionTyped`, `optionRenamed`, `optionTone`.
- A settings line's `pick`, `picked` and `pickLabel`: a box at its left, 6 px in and 8 from the line, the line itself
  still pressed; ← to the box, → back, Space turns it, ↑ ↓ along the boxes.
- The demo's Properties (from the palette): Status's options and a History choosing two revisions to compare;
  `test/properties.mjs` with the shot `options-list`.

## 0.79.0 (2026-12-13)

Comments in the margin of a page drawn by Prose (gap 101; decision 0101).

- `CommentedProse`: the page the app draws as its children (a `Prose`), its threads in the margin beside their words,
  fed by a `CommentSource` as `CommentedText` is. Words chosen offer Comment (or Ctrl+Alt+M); a press on marked words
  opens their thread.
- A thread's words found by their quote as Mythwright finds them: with the words either side as they were under the
  same headings, then anywhere; under the same headings; anywhere; else under the rest as on words since changed
  (`quoteFound`, `quoteAnchorOf`, `core/quoted.ts`). A quote over several blocks is a line of each. `Anchor` keeps
  `before`, `after` and `under`.
- The marks are the browser's highlights (`mg-commented`, `mg-commented-open`), a faint ground and a line under the
  words as Mythwright's; boxes under the words where a browser has none. `readBlocks` reads a drawn page as blocks.
- `CommentMargin` and `SaidLine` exported, the margin both parts draw. Also exported now, missed in 0.78.0: the
  composer bar's `ComposerBar`, `SecondSend`, `BarEmoji`, `BAR_ORDER`, `BAR_DROPS`, `barHas` and the rest, and the
  emoji's `colonTyping`, `shortcodeFound`, `shortcodeOf`, `shortcodeWhole` and `putEmoji`.
- The demo's Spec page (from the palette): Edit the page moves a section and changes words; `test/commentedpage.mjs`
  with the shot `commented-page`.

## 0.78.0 (2026-12-13)

The composer's bar as Mythwright's (gap 100; decision 0100).

- `Composer`'s `layout="bar"`: one bar over the words, in Mythwright's order: attaching, the emoji, bold, italic,
  underline, strike, the kind of line, the link, numbers, bullets, quote, code, a block of code, "…", a rule, Widen, a
  second send and Send. Measured against Mythwright's channel composer: a 483 px bar of 30, its parts 6 px apart, the
  words 8 px under it and 48 tall, the box as wide as the bar in the middle of a 720 px composer (token
  `composer-width`).
- As it narrows the tools drop under "…" in Mythwright's order, the block of code first, Bold, the link and the list
  never (`core/composerbar.ts`); "…" offers them in the bar's order, each kind of line its own line, by the keys.
- Underline (`++`, Ctrl+U) and the kind of line (Text, Heading 1 to 3) are tools of `formatWritten`; Prose draws
  `++…++` underlined.
- `emoji`: the picker's button on the bar, and `:` with a name offers emoji (↑ ↓, Enter or Tab), a whole `:name:` its
  emoji at once (`colonTyping`, `shortcodeFound`, `shortcodeWhole`, `putEmoji`).
- `wide` and `onWide`: Widen, Enter a new line while wide and Ctrl+Enter sending. `second`: a second send beside Send
  (its words, or a function of the words written), said short on a narrow bar, sending with `second: true`.
- The demo's Channel has the bar; `test/composerbar.mjs` with the shot `composer-bar`; the shot `message-list` takes it.

## 0.77.0 (2026-12-13)

An outline's search as Mythwright's side panels search (gap 99; decision 0099).

- A tree's or an outline's filter finds a line by every word typed, each anywhere in its name, in any order (it kept one
  run of letters): `wordsOf`, `saysEvery`.
- Where nothing listed says what was typed, the outline says so: "Nothing listed here says “…”." (`nothingSaid`).
- `head.search.offer` (and `offerKeys`): while anything is typed, a line under the box offers "Search everything for
  “…”" with that search's keys, the words cut at 60 letters (`everywhereWords`); a press, Enter or Ctrl+K in the box
  hands the words on. `searchEverything(app, words)` opens the search of everything with them written.
- The demo's Workspace offers it; `test/outlines.mjs` holds each.

## 0.76.0 (2026-12-13)

A view's parts opened from an app's Settings, and a settings line's own choices (gaps 102 and 103; decision 0098).

- `TableViews`' `editing` (a `ViewEditing` the app keeps): `open('properties' | 'filter' | 'sort' | 'group', anchor)`
  opens that part of the view shown under the app's own line, on the same view and draft, so what is chosen there is a
  chip under the view at once. Property visibility is new: a switch for each property, the first kept, its count said.
- `propertiesShown` and `shownSaid`: every column but the first counted, as Mythwright's Settings ("0 of 4 shown" for a
  table of one field and its four stamps hidden).
- `SettingsLines`' line `choices`, `chosen`, `choose` (with the list's `app`): the chosen one's words and a down chevron;
  a press or Enter opens them under the line as a menu as wide as it, 2 px below, the check at the right, as
  Mythwright's Rows written by. `app.menus.show` takes `{ wide, checks: 'end' }` for any menu.
- The demo's Inspections' gear opens the four parts; the Workshops' Rows written by has its choices. `test/viewparts.mjs`
  with the shot `line-choices`; the shot `settings-lines` takes the new line.

## 0.75.0 (2026-12-13)

A sign-in page (moonglass-10; decision 0097).

- `SignIn`: what anyone sees with no session, a page of its own on the bare ground: the app's mark, name and where it
  is; what is said first (how a one-time link is had); a refusal of the app's as a sentence (`refused`); and its ways
  in as data (signing in, registering with an invitation), chosen by a Segmented, each its fields and its button.
- What is written is handed to the app, whose answer is nothing where it let them in or a sentence where it refused,
  drawn under the fields in the error ink, what was written kept; the button waits meanwhile. `onAddress` is told
  the address's `#` changed (a one-time link pasted into the bar). The kit decides nothing of who comes in.
- Measured against Mythwright's sign-in: a 420 px box, 22 px in, its parts 14 px apart, a 20 px/650 title, labels at
  12 px, a 34 px button. Tokens `signin-width`, `signin-pad`, `signin-gap`; corners `--mg-radius-signin`, square.
- The demo's Sign in (Alt+Shift+F) against a stand-in server; `test/signin.mjs` with the shot `signin-page`.

## 0.74.0 (2026-12-13)

A dialog's width the app sets, and the 3D graph stage as Mythwright's (gaps 98 and 97; decision 0096).

- `Dialog`'s `width` (and a registered dialog's): pixels, within the window less 32 px. Mythwright's forms (Add a
  council) are 600 where the kit's sizes are 400, 520 and 860. The demo's Trials has New trial at 600.
- The 3D graph stage, measured against Mythwright's: its ground the stage's own (the scene drew its background through
  the tone mapping, a darker grey; it is drawn on nothing now, the stage showing through, the same pixel flat and
  deep); titles under the dots where the stage says `titles="under"`; no rung and tier said in its corner (a three
  surface's `badge: false`, the badge kept hidden for checks); and the app's `mark` at the right of the foot.
- `test/atlas.mjs` holds each; `test/trials.mjs` the dialog's width, wide and narrow.

## 0.73.0 (2026-12-13)

Charts batch 2 (moonglass-19; decision 0095): a chart's own bar, its zoom kept as a range, a chart filling its page,
points coloured by a column, a scatter along a time, and a group of a table of figures said in one cell.

- `Plot`'s `bar` (with `app`): Mythwright's bar over its panels, shown while pointed at or holding the keyboard. Zoom in,
  out, to a percentage typed or turned with the wheel, and Reset; a drag zooms into a box along x, y or both, pans, or
  chooses points; a log scale the app keeps (`onLog`); the points in range as CSV; saved as a picture or a drawing;
  full screen; each series shown or hidden; below 560 px all but zooming fold under More. Each a command with keys in
  the context `plot`; Mythwright's Shift+L, Shift+P and Shift+S are L, I and D here, as Shift and a letter is that letter.
- Measured against Mythwright's: a 28 px row, 26 px tools a pixel apart, 1 by 14 px rules, a 24 px zoom box.
- A zoom said beside the key; Keep range hands it to the app (`onKeep`), which holds the chart by `held`. Points chosen
  are told (`onChoose`), the rest fade, copying takes them alone, Esc lets them go (and any zoom).
- `height: 'fill'`: the box's height shared by the panels, following it. `colourBy`: a key headed by the column, the
  look's colours but its orange, the eighth value and on quiet. `xTime`: a scatter ruled at whole steps of time, a
  point's time said in full. Fault: a scatter with `xSaid` said a point's x as a number in its tip; it says it by `xSaid`.
- `FigureTable`'s `across`: one cell across a whole group of a row ("not measured"), right-aligned and quiet.
- Pure and tested: `src/core/plotzoom.ts`, `src/core/plottime.ts`, `src/core/plotkeys.ts`.
- The demo's Trials (from the palette): `test/trials.mjs` with the shot `chart-trials`.

## 0.72.0 (2026-12-13)

A document drawn as the page it is published as (gap 90; decision 0094).

- Fault: a view opened gave the keyboard to its first stop by scrolling to it, so a page of prose whose first stop was
  a table far down opened at the table. The keyboard is given still (`openView`); a view opens at its top or where it
  was left.
- `Prose`'s `look="page"`: the page's own ground and ink, light or dark as the system says, its room, its one column in
  the middle, its type and headings, code on the wash with no head or marks, links in its accent. Tokens:
  `page-scheme`, `page-corners`, `page-size`, `page-line`, `page-column`; its inks are variables, light and dark.
- Measured against Mythwright's published page (its own stylesheet, the Readme's first blocks written as its renderer
  writes them, at the same width): the heading, the paragraphs, the picture, the second and third headings and the
  list stand at the same places and sizes to the tenth of a pixel, light and dark.
- The demo's Published (Alt+Shift+X): the Readme as it is published; `test/published.mjs` with the shot
  `prose-published`.

## 0.71.0 (2026-12-13)

A Segmented option's height, a side peek's width and way up per opening, a look's record ink for a graph, a group of
fields with no box, and a head's buttons under its title (84, 95, 96, 89, 91; decision 0093).

- Fault: a group (`.mg-group`) hid its overflow but could still be scrolled, and a focus given to a side peek while it
  slid in scrolled it sideways, its tabs and body left shifted (19 px, once in five copies of `test/peek.mjs`). A group
  is clipped now (`overflow: clip`), and the peek takes the keyboard without scrolling (`focusLater`'s `still`).
- Fault, found by that: a `Popover` held by a group at the full tier stood past the group's edge, which clips it (the
  Orders' filter rule, its Add out of reach where chips stood before + Filter; the check had scrolled the group to
  press it). A popover is kept inside what holds it where that clips it.
- `test/reactions.mjs` reads where the picker stands once its pop has come to rest (it read 5 px for 2 mid-way, two
  copies in three).

- Fault (84): `segmented-height` set the whole row, so with its padding and border each option came out 22 px where
  Mythwright's are 28. It is now each option's height, the row 6 px taller; 0 is as before. An app that set the row's
  height sets its options' now.
- A side peek's width per opening (95): `peekLink(app, address, { width })` and `app.peeks.open(tab, address, { width
  })`, held to `peek-width`'s bounds, kept with the address in the peek's trail; `app.peeks.width`, `peekWidth`,
  `peekWidthWithin`.
- `--mg-record`, a record's ink, worn by every look (Mythwright's say their agents' ink, the rest their third chart
  colour). `GraphCanvas`'s `colourOf` may answer a look's token (`var(--mg-record)`), read from the page each frame
  (`inkOf`), so a graph follows its look. The demo's Atlas draws its checks in it.
- A peek's first opening may say where Back goes (91): `{ up }` with `peekLink` and `app.peeks.open`, so a peek opened
  by its address alone offers ‹ up to its list (`PeekOpening`).
- `PageHead`'s `wrap` (89's rest): a big or compact head's buttons go under its title, at the line's start, where a
  long title or path leaves them no room. The demo's Inspections has it.
- `peekWidth`, `peekWidthWithin`, `inkOf` and `INK_UNSAID` are offered from the kit's index.
- `FieldGroup`'s `look="heading"` (96): no box, its legend a heading over its fields as Mythwright's contract form draws
  it, 12 px at 600 in the dim ink; `field-heading-size`, `-weight`, `-under` and `-after`. The demo's Requests has one;
  the shot `requests-page` is taken again.

## 0.70.0 (2026-12-13)

An emoji picker and reactions (decision 0092; gap 5), and a popover placed under its anchor wherever it stands.

- Fault: a `Popover` (the date picker, a select's list, a field's offers) inside a group at the full tier or in a
  dialog stood where the window's corner is not (the date picker in New order 450 px from its field). It places itself
  from whatever holds it now; the shot `fields-calendar` is taken again.
- `EmojiPicker`: found by name, the recent first, an app's own emoji (`ownEmoji`) drawn as their pictures, ↓ into the
  grid, the arrows, Home and End, Enter, Esc; what the keys are on named under it.
- `Reactions`: chips with counts and who in their tips, the reader's own lit, turned at once and put back with the
  app's sentence where it refuses; + opens the picker on the page's body (drawn there by a tree of its own, not
  `preact/compat`'s portal, which changed how every range input heard its keys). `--mg-radius-reaction` for a pill.
- `EMOJI_SET`, `emojiFound`, `chosenRecent`, `gridStep`, `reactedSaid` and the rest in `core/emoji.ts`.
- The demo's Reactions (Alt+Shift+Z); `test/reactions.mjs` with the shot `reactions-picker`.

## 0.69.0 (2026-12-13)

Measures of Mythwright's Requests and a table's Settings: a top row's title, a method's mark, boxes, buttons, fields, a
peek's way back and a title renamed at its place's size (85, 86, 87, 88, 91, 92).

- Tokens, each default as before: `page-head-top`, `page-top-title-size`, `page-top-title-weight`, `peek-head-block`,
  `input-height`, `input-pad-block`, `input-pad-inline`, `input-ground`, `button-weight`, `field-group-top`,
  `field-group-side` and `field-group-bottom`.
- `Pill`'s `mark`: a method's mark in a state's ink on the quiet ground. `ghost` on a kit button.
- `Field`'s `labelAt="beside"`. `TitleField`'s `size="place"`.
- A side peek with a close alone shows ‹ before its name where it can go back.
- The demo's Requests (Alt+Shift+Q); `test/requests.mjs` with the shot `requests-page`; `test/peek.mjs` reads the way
  back. The demo's token list is wider for the longer names (the shot `tokens-layout`).

## 0.68.1 (2026-12-13)

- `test/shots.mjs` chooses each look by its command: it looked for the theme as a row of buttons, which the Line's
  settings have drawn as a choice for some versions, and so stopped at its first step. Its shot `demo-1440x860` is
  taken again with the choice in it.

## 0.68.0 (2026-12-13)

A size token written in CSS, an outline drawn as a flat rail, columns of words, and a message's link opened in place
(decision 0091; ArgoFab's four Outline asks and its size tokens; 89, 94).

- A `px` token with `lengths` takes a length written in CSS, checked piece by piece (`cssLengthRefusal`):
  `page-margin`, `content-width` and `peek-width` do. Their refusals now say they take one.
- `Outline`'s `marks="drawn"`, `indent="none"`, `insideSaid`, `cursorMark="ring"` and `tagInk="accent"`.
- An outline column `kind: 'words'` with its `width`: words only read at a line's right. The tokens `boxed-title-size`
  and `boxed-title-weight` for a boxed panel's title.
- `MessageList`'s `onLink`, passed to each message's `Prose`: an app's own address opens in place (94).
- The demo's Repository (Alt+Shift+P); `test/repo.mjs` with the shot `outline-repo`; `test/framed.mjs` reads a margin
  written in CSS, `test/messages.mjs` a link opened in place.

## 0.67.0 (2026-12-13)

Settings lines, a grid's tools held at its edge, and a grid's row opened (decision 0090; 60, 68).

- `SettingsLines`: groups under quiet headings, lines of an icon, words, a value at the right in the words' type, a
  chevron or a switch, faint words under, Remove in the error ink; ↑ ↓ Home End along the lines that may be pressed, →
  presses one that opens, `at` rests the keys on the line a part was opened from. `lineStep` and the rest in
  `core/lines.ts`. The glyph `chevron`.
- `TableView`'s `toolsPinned`: the row's tools and menu held at the right edge under a head of their own as the grid
  scrolls sideways (`--mg-pinned-ground` for their ground).
- `TableView`'s `onOpen`: Enter or a double press on a cell not to be edited opens the row; `TableViews` gives the grid
  its `onOpen`.
- The demo's Workshops (Alt+Shift+O); `test/workshops.mjs` with the shot `settings-lines`.

## 0.66.0 (2026-12-13)

The view shown told to the app, and New as a menu (63, 64).

- `TableViews`' `onShown`: told the view shown, its draft where it has one, as it is first drawn and as it changes;
  `footOf` draws the grid's foot for that view, given how many rows of data it holds.
- `TableViews`' `newItems`: New as a menu of what the page can make, given by the app as it opens, by a press or the
  keys.
- The demo's Inspections: New is a menu, its foot counts what the view shown holds; `test/heads.mjs` reads both.

## 0.65.0 (2026-12-13)

The charts batch: a chart's options for another's look, and a table of figures (decision 0089; 66, 69, 78, 80, 81, 82).

- `Plot`'s options, the usual kept: `width="fill"` follows its box; `head={false}`; `legend="words"`; `ticks="halves"`
  with `whole` and `tickUnit`; `labelsAt` (`ends`, `thinned`); a series drawn as dots over bars (`draw: 'dot'`); a
  scatter along a time (`xSaid`); the app's settings over it (`tools`); `pad`. A lone value in a line chart is a dot.
- `FigureTable`: heads in small capitals, numbers at the right, a bar for each value's share, heads grouped over their
  columns. The token `figures-head-size`.
- `StatTile`'s `ground="panel"`, and the token `stat-figure-size`.
- The graph's `dotRadius`, `LayoutForces` and the painter's types offered from the index.
- The demo's Measures (Alt+Shift+U); `test/measures.mjs` with the shot `chart-measures`.

## 0.64.0 (2026-12-13)

A graph drawn as Mythwright's, and in three dimensions (decision 0088; gap 65).

- `GraphCanvas`'s options, the usual kept where none is given: `tools={false}` for the app's own head, which keeps
  `words` and `hidden`; `look="boxed"` with a status line at its foot (`status`); `marks="dots"`, round dots sized by
  their links (`dotRadius`); `titles="under"`; `forces`, the layout's forces tuned for a tighter one.
- `dims={3}`: laid out in three dimensions by the same kit, in the worker, and drawn by the painter the app hands it
  (`deep`), the three module's `graphIn3d`: spheres sized by their links, lines, the most linked titled; the arrows go
  by where each thing is seen.
- The tokens `graph-stage-margin` and `graph-status-shape`; the surface says `data-shown` and `data-view`.
- The demo's Atlas (Alt+Shift+A); `test/atlas.mjs` with the shot `graph-atlas`.

## 0.63.0 (2026-12-13)

A message's time in the app's words, and a Segmented's height as a token (gaps 83 and 84).

- `MessageList`'s `time`: a function from a message's time to its words, used beside the name, beside a carried
  message and in what is read out, so an app writes the reader's clock and zone (`7:23 PM MST`); `messageTime` by
  default. The demo's thread writes its times on a twelve-hour clock; `test/messages.mjs` reads both.
- The token `segmented-height`: a `Segmented`'s whole height, times `--mg-tall`, its options' words centred; 0 (the
  usual) leaves it to its words and room. `test/kit.mjs` sets it to 28 px and back.

## 0.62.1 (2026-12-13)

A fault in a check, found by the whole suite on 0.62.0.

- `test/toolbar.mjs` blurred the composer's words before the tool from "…" had given them the keyboard back (a frame
  after it writes), so in two copies of three the words took it again and drew their choice into the shot
  `composer-tools`. It waits for the words to have the keyboard first.

## 0.62.0 (2026-12-13)

What a change changed, and a text of code shown and edited (decision 0087; inventory 21, 67).

- `DiffView`: two texts in one column or side by side, each line's numbers, the words that changed marked within a
  line, kept runs folded round the changes and opened by a press, n and p from change to change; a row at a time. The
  difference is the kit's own (Myers' fewest steps over lines, then words).
- `CodeView`: a text coloured by language beside its line numbers, a row at a time, a search; editable through the
  browser's own text box over the coloured rows, so typing and undo are the browser's, Tab and Shift+Tab indenting the
  lines chosen. No outside editor library.
- The demo's Changes (Alt+Shift+D); `test/changes.mjs` with the shot `changes-views`.

## 0.61.0 (2026-12-13)

A value raw or as a tree, and two values' differences as one tree (decision 0086; 47, gaps 74, 75 and 76).

- `ValueView`: a value's JSON raw or as a tree that folds, two levels open, each branch its count and each leaf its
  value in its type's ink; drawn a row at a time; the keys of an outline; a search that opens the branches over what
  it finds, Enter between them; Copy. Raw or Tree is the app's to keep (`shown`, `onShown`).
- `ValueDiff`: two values compared key by key, added, removed and changed marked, a changed value beside what it was,
  what is the same folded, the counts said.
- `Segmented`'s `counts`: a count beside an option's name in the faint ink, the chosen option bold (gap 74); the demo's
  Run chooses which steps its row shows by one, `run-views` re-baselined for it.
- A menu item's `face` (the app's someone, as an avatar at its start) and `wrap` (its lines whole, the menu no wider
  than a reader's line); an `IconButton`'s `marked` (a dot, its words said with its name) and a board column's
  `marked` on its menu's button (gap 75). The demo's Lanes: the bot's rule as a wrapped line with its face, Building's
  button marked.
- `ChoiceCards`: a choice of a few options as cards, each with its sentence, a radio group by the keys, labelled by its
  `Field` (gap 76). The demo's New order chooses its delivery by one.
- The demo's Values (Alt+Shift+V); `test/values.mjs` with the shot `value-views`.

## 0.60.1 (2026-12-13)

Two faults fixed (gaps 77 and 79).

Fixed (gap 77): a narrow table's cards were drawn on `--mg-card`, which Mythwright's looks give their yellow card ink,
so every card but the chosen one was yellow there. A card's ground is now `--mg-card-ground`, the panel's ground by
default; an ink token is never a ground. `test/cards.mjs` holds a card to the panel's ground in every look.

Fixed (gap 79): `TableViews` took its views only as it was first drawn, so a view made or removed elsewhere showed only
after a reload. Views the app gives later now take effect, the view shown kept where it is still given (a new array of
the same views changes nothing). The demo's Ledger views make and remove one from the palette; `test/serverviews.mjs`
holds it.

## 0.60.0 (2026-12-13)

A log that follows a stream, a run's steps as boxes and as a graph, and a message list's parts and reveal (decisions
0084 and 0085; 42, 46, 48, gaps 70, 71 and 72).

- `LogView` over a `LogSource`: what is kept read first, then lines as they come, followed at the foot; scrolled up,
  what is read stays still and the lines come are counted on a button that goes back down. Windowed by measured
  heights, wrapping or one row each; monospace, a line's time and level quiet, its tone by its level; earlier lines
  fetched near the top, the start let go of said; a search (Ctrl+F, Enter and Shift+Enter) and Copy (42).
- `MessageList`'s `parts` (the app's content under a message's words, measured with the line as it changes height),
  `initials` (passed to its avatars) and `reveal` (a message brought into sight with the keyboard, older pages fetched
  until it comes) (70).
- `StepRow`: a run's steps as boxes with arrows between, lit by state, ← → Home End and a press choosing (46).
  `RunGraph`: the steps' list beside a canvas of nodes laid out left to right in the order they ran, by what each
  needs where said; chosen in one, chosen in the other; the canvas a `ZoomArea` that fits until moved (48).
  `ZoomArea`'s `fitMost`, `fitLeast` and `fitView`.
- Panels that meet with `dock-edge` 0 draw one line where they meet, not two (71).
- `GraphCanvas`'s `onChoose`: each choice told, by a single press or the keys, null on letting go (72).
- The demo's Run log (Alt+Shift+L) and Run (Alt+Shift+R); the Channel's avatars by `firstWordsInitials`, a choice answered in place under a
  message, and Go to the channel's first message in the palette. `test/logs.mjs` and `test/runs.mjs` with the shots
  `log-view` and `run-views`.

## 0.59.0 (2026-12-13)

The frame's measures and quiet lines (decision 0083; gaps 61 and 62).

- `rail-width`, `dock-edge`, `dock-grab` and `dock-padding` as tokens, each default as before: the client's rail of 44 px
  and panels that meet with an edge of 1 px, still grabbed over 8 px that take no room (61).
- A menu's quiet heading (`kind: 'heading'`) and an item's `hint` under its label; `page-quiet-line` for a page head's
  quiet words (62). The demo's Lanes' column menu has both.

## 0.58.0 (2026-12-13)

A message list (decision 0082; the client's inventory, MessageList).

- `MessageList` over a `MessageSource`: each message its author's picture, name, a quiet word and time, its words by
  `Prose` (compact, the app's marks), one carried on by its author within five minutes drawn without its name; a line
  for each day and one before what is new since `lastRead`.
- Lines of their own heights measured as drawn, only those in sight drawn; older messages fetched near the top with the
  first line in sight kept still; at its foot it follows what comes.
- ↑ ↓ Home End from message to message, Enter a thread beside the list; the app's actions done by the source's `act`, a
  refusal said under the message; a message sending drawn faint. The rules are `src/core/messages.ts`, with tests.
- The demo's Channel (Alt+Shift+M): 1,200 messages over four days, 80 at a time; `test/messages.mjs` with the shot
  `message-list`.

## 0.57.0 (2026-12-13)

Six small gaps from the client's side by side (54, 56, 59, 43, 44, 57 and 58), on decision 0081 and the earlier looks.

- Fixed: ↓ from a side panel's search box did nothing where the first line found already had the outline's cursor; the
  keyboard now goes to it.
- `TableView bandRows`: the app's own lines under a band's heading (a project's team over its agents), each measured,
  the list still laid out by arithmetic (`spaced`, `windowIn`, `scrollIn`, `followedTall`; 54).
- `TableView cards`: each row a card of its fields below a width of the table's own room, the keys, editing and the
  windowing kept (56), a table out of sight never taken for a narrow one; the demo's Inspections, Crew and Orders narrow
  to cards.
- `TableView rowTools`: the app's icon buttons at a row's end, named by their tips and reached by Tab; `PageHead icon`
  before a big or compact title (59).
- An outline's head and lines as tokens, a tag as faint words (`tags="words"`), the keyboard's line marked only with the
  focus (`cursorMark="focus"`) and a lesser line (`small`; 43). A board's column count at its head's end (`count="end"`),
  a menu beside its name (`columnMenu`), the room between cards (`gap`) and its head's and cards' room as tokens (44).
- A settings page's sections under headings with their glyphs, and a section's main action at its title's right (57).
- Prose's room round its blocks as tokens: above a second heading, a quote boxed, code on a grey ground, a table's rules
  in the words' ink, and a circle as the mark of a link that leaves (58). Every default as before.
- The shots `table-list`, `outline-workspace`, `board-lanes`, `settings-page` and `prose-page` taken again with the
  demo's new parts; `table-cards` is new.

## 0.56.0 (2026-12-13)

Three small gaps from the client's side by side (52, 53 and 55), on decisions 0076 and 0077.

- Fixed (52): a view kept on the page passed a change on to its source but not a row added, so a grid's foot did nothing
  under `TableViews`. The view's source now adds through the source it shows (`add`, `adding`), the row standing where
  the view puts it. The demo's Inspections add their rows so.
- A list's faint line in a tone (`subTone`: good, warn, error), for a state such as "Running" (53); the shot
  `table-list` taken again with the Crew's.
- `form-label-size` (13) and `form-label-line` (0, the words' around it) for a form's question's label (55).
- 54 (room for an app's rows under a list's band head), 43 and 44 stay queued.

## 0.55.0 (2026-12-13)

The composer's folding toolbar, drawn flush (decision 0080; gap 16).

- `Composer tools`: bold, italic, struck, code, a link, the lists, a quote and a code block over the words, each with
  its tip and keys, used on what is chosen; on one line at any width, the least used under "…" by the keys as by a
  press. `formatWritten` and `foldTools` are the core's, with tests.
- `Composer look="flush"`: no ground or box, the tools over the words.
- The demo's Guide has a comment with them; `test/toolbar.mjs` with the shot `composer-tools`; the shot `page-top`
  taken again with the comment under the page.

## 0.54.0 (2026-12-13)

A page as Mythwright draws one (decision 0079; gaps 32, 33 and 34).

- `PageHead look="top"`: a row 44 px tall that stays in sight, where it is (`sep` between the steps), the page's `icon`
  and its title at 13 px and 600, what it offers at the right; `page-top-inset` its inset.
- Prose's `prose-h3-weight` and `prose-away-mark` (a mark before a link that leaves) as tokens; the rest of gap 33 was
  the prose tokens of 0.46 and 0.50. Defaults unchanged.
- Prose's page blocks: `pageBlock` names the links that are pages, each drawn as a block with its icon and title as the
  app says it is now; `onNewPage` draws New page under the last.
- The demo's Guide (Alt+Shift+G); `test/pages.mjs` with the shot `page-top`.

## 0.53.0 (2026-12-13)

The start page's parts as Mythwright draws them (decision 0078; gaps 27, 28, 29 and 51).

- `SearchInPage`: the search of everything placed in a page, its box 40 px tall at 15 px, what it finds under it with
  how many, each its kind, title, where it is and its words with what was asked marked; ↑ ↓, Enter, Tab and Esc.
  `Found` takes `kind` and `where`; `markedFound` and `foundCount` are the core's.
- `Panel` and `PanelLine`: a boxed panel with a head over lines divided by rules, each a badge, a bold title over what
  it says and an action at the right.
- `Badge`: a word on a soft ground in a tone (`good`, `warn`, `error`, `neutral`), its dot or none; `badge-shape` makes it
  a pill where a look asks.
- `Pill tag`: a tag in one of nine tones, chosen (0 to 8) or worked out from its name (`tagTone`); Mythwright's looks say
  `--mg-info` and `--mg-card` for its tones.
- Fixed: a view opened by its key gave itself the keyboard a frame later even where a field of it had been given the
  keyboard in between, the field that had it before the view was hidden among them; keys typed there went to the view.
  The keyboard inside the view now stays where it is.
- The demo's Start (Alt+Shift+H); `test/start.mjs` with the shot `start-page`.

## 0.52.0 (2026-12-13)

A view the app draws and a field as a form draws it (decision 0077; gaps 38, 39, 49 and 50).

- `TableViews` `bodies`: a view may name a body the app draws (`View.body`), a form among the tabs with its own icon,
  offered under + and in a tab's Layout beside the kit's layouts; while it is shown the rows' tools are not drawn.
- `Field look="form"`: the label at 600 in the words' ink, `required` drawing the kit's mark and telling the control,
  `help` between the label and the control. `TextBox`, a box of two lines; `TitleField`, a title drawn as words until
  it has the keyboard, Enter keeping it, Esc putting it back, a refusal said under it.
- The side peek's width, head height, title size, weight and line as tokens, and its controls a choice
  (`peek-controls`: `trail`, or `close` alone at the left). Defaults unchanged.
- `ViewTabs` `end`: something at the right end of the tabs' row; the Lanes' Add card stands there (the shot
  `board-lanes` taken again).
- The demo's Inspections have an Ask view. `test/forms.mjs` with the shot `form-view`; `test/peek.mjs` holds the
  tokens; the shots `head-compact` and `table-grid` taken again with the Ask tab.

## 0.51.0 (2026-12-13)

A table's grid and a list in columns as Mythwright draws them (decision 0076; gaps 37 and 41).

- `TableView look="grid"`: no column of numbers, heads in the words' case at 12.5 px with their kind's icon, the first
  field bold, the columns filling the width with + at the end (`onAddField`), rows of 34 px with lines between the
  columns, and a foot with + New and the count (`foot`).
- `look="list"`: no numbers, a band's name in capitals with its count apart (`bandCount`), the first field bold in the
  link's ink (`--mg-link`, said by Mythwright's looks), rows of 36 px with a rule between, a menu at each line's end
  (`rowMenu`), and rows of two lines where asked (`sub`: a faint line under the first field's words, each row as tall
  as a row drawn measures, still windowed by arithmetic; the heads stay a line tall).
- Each is options one may give alone (`numbers`, `heads`, `lead`, `fill`, `lined`, `ruled`, `rowHeight`, `bands`), and
  the app may draw a cell (`cell`) and a head's icon (`headIcon`); `TableViews` passes them through (`table`).
- A band's parts (`bandOf`) from a view kept on the page and one the server shows.
- Fixed: a button in a table (a row's menu, the foot's +) had Enter taken as a cell's key, and a table drawn without the
  app's keys had them answered by the last table that had them. A table's keys now act only inside it.
- The demo's Inspections drawn as a grid; its Crew (Alt+Shift+C) a list in columns. `test/grids.mjs` with the shots
  `table-grid` and `table-list`; the shot `head-compact` taken again over the grid.

## 0.50.0 (2026-12-13)

A page head and a table's views as Mythwright draws them (decision 0075; gaps 35, 36, 23 and 45).

- `PageHead look="compact"`: the title at 20 px and 650 with no rule under it, `where` a path above it (each step but
  the last a link), `said` beside the title on its baseline, `quiet` words then the buttons at the right. The big head
  is unchanged; `PageHead` now lives in `src/preact/head.tsx`.
- `IconButton`: a square icon named by its tip, pressed, counted or opening a registered menu, with words where a head
  says them (Follow). `ViewTabs`, `ViewTools` and `FindWords`: a thing's views with their layout's icons and +, its
  tools as icons with the main action at the right, a search opened by its magnifier.
- `TableViews bar="icons"`: those parts over the table; + adds a view of a layout from its menu, Sort a menu of the
  fields, a view's layout and colours in its tab's menu, New the primary button (`onNew`, `newLabel`), the app's
  drawings per layout (`icons`).
- A board's head (gap 23): the demo's Lanes under a compact head with its view, +, filter, sort, search and New; the
  shot `board-lanes` taken again.
- Fixed: two `TableViews` drawn at once shared their menus' names, so a column's menu could act on the other table.
  Each now registers its own.
- `prose-code-line` (1.55) and `prose-table-line` (0, the prose's own) as tokens (gap 45); Mythwright's are 1.5 and 1.4.
- The kit's glyphs gain each layout's mark, filter, sort, search, link, pin, gear, bell and more.
- The demo's Inspections (Alt+Shift+I); `test/heads.mjs` with the shot `head-compact`.
- `test/remount.mjs` waits for the backdrop's layer to have gone before it counts it, where it waited a fixed 120 ms
  that a loaded machine outlasted (one copy in three failed so).

## 0.49.0 (2026-12-13)

A board as Mythwright draws one (decision 0074; gaps 21 and 22).

- `columns="open"`: no box round a column, the columns sharing the width, a column's `says` under its name, and its
  letter shown only while `m` asks which column.
- `fit="face"`: each card as tall as its face, measured as it is drawn and as it changes, the column still drawing only
  the cards in sight. The column's arithmetic is the cards' heights (`stacked`, `inSight`, `scrollToCard`,
  `landingAt`); with every card the usual height it is the fixed board's own, held to the pixel by a test.
- The demo's Lanes (Alt+Shift+B): the orders with every third title long. `test/board.mjs` holds the columns open, the
  cards one under the other with nothing overlapping, a column of 300 still drawing a few, `m` showing the letters and
  End reaching the last card whole; the shot `board-lanes`.
- A board's head and views (gap 23) wait for the page head they share (gap 35).

## 0.48.1 (2026-12-13)

A fault in the board, found while building 0.49.0.

- Fixed: a board whose view was put out of sight with a card picked near a column's end asked its hidden column to
  scroll every frame, for ever, and the page stopped answering. A board with no room to scroll in asks nothing, and
  the scroll kept is set again only where it changed.
- `test/board.mjs` puts the Orders' board out of sight after End and holds the page to answering within a frame or two
  (it hung before the fix).

## 0.48.0 (2026-12-13)

One outline for a side panel and a step rail (decision 0073; gaps 11 and 12, and ArgoFab's eight needs).

- A side panel as Mythwright draws it: `head` (a title, icon tools, Expand all and Collapse all among them, and a
  search box with its keys that narrows the lines; `focusOutlineSearch` for the app's command), `fold="box"` (a square
  with a plus or a minus), `guides` (a tree's lines, `guidesOf`), `icon` (the app's in place of the kind's square), a
  node `strong` and its `tag`. New glyphs: `expand`, `collapse`, `plus`, `folder-plus`, `fold`.
- A step rail as ArgoFab draws it: `sideKeys="branches"` (← → on a leaf left to the page, `outlineKey`), `cursor` and
  `onCursor` (told as the keyboard moves, by keys, a click or the focus), several states a line (`statesOf`), a `note`
  said and not drawn, `line: 'action'` (its `keys` shown, run by `onAction`, never opened or kept; `opens`),
  `line: 'section'` (a heading with its count at the right), `current` as where the keyboard lands (`cursorOf`), and
  `branchClick="toggle"`.
- An outline given a `current` lands the keyboard there, where it landed on the first line before.
- The demo's Workspace (Alt+Shift+K, its search Alt+Shift+J) and Rail (Alt+Shift+Y, Add a step Alt+Shift+N);
  `test/outlines.mjs` holds them, with the shots `outline-workspace` and `outline-rail`.

## 0.47.1 (2026-12-13)

Security faults in the desktop window (`moonglass-window`), found by the analyst.

- Fixed: a link inside a `--dist` folder led out of it, since a path was checked a part at a time; a file is served
  now only where it is inside the folder with every link followed (`inside`).
- Every answer says `x-content-type-options: nosniff`, and a file says `content-security-policy` (`policy`): its own
  origin, pictures, media and fonts made on the page, workers from its own code, no object, in no one's frame.
  `--reach ORIGIN` (repeated) names an origin of an extension's service its pages may load from and send to; only an
  origin is taken (`may_reach`), never a word of the policy's own.
- Fixed: the window's top went to any `data:` or `about:` page; only `about:blank` now.
- Fixed: an address handed to the system's browser is `http`, `https` or `mailto` only, with no white space, control
  character or quote (`may_go_outside`), and on Windows goes to the shell's explorer, not `rundll32`'s
  `FileProtocolHandler`.
- Each app's web view store and cookies are its own (`webview_folder`); on macOS, where the web view keeps no folder,
  a store is named from the app's id (`store_of`, built only there).
- Each with a test that tries the way round it: a linked file and folder, the policy and `nosniff` on every answer,
  words in `--reach`, `data:` and `about:srcdoc`, addresses with spaces, quotes or another scheme, and two ids' stores.

## 0.47.0 (2026-12-13)

The look's text, its buttons and a page's type, as tokens (decision 0072; gaps 30, 31, 33 and 40).

- `line`: the line height the look's text inherits; 0, the usual, is the font's own. A number token may say what its
  variable is at 0 (`zero`).
- `button-height`: a kit button's height times `--mg-tall`, its line centred at any line height, size and density.
  Unsaid, a button is as before.
- Mythwright's looks say 1.45 and 28 px; a value the app applies lies over them. Their shots changed.
- A page's type as tokens, each default as before: `prose-gap`, `prose-item-gap`, `prose-h2-size`, `prose-h2-weight`,
  `prose-h2-rule`, `prose-h3-size`, `prose-h3-ink`, `prose-h3-case`, `prose-code-size`, `prose-code-head`,
  `prose-code-copy`, `prose-table-width`, `prose-table-size`, `prose-table-lines`, `prose-link-ink` and
  `contents-title-size`. Mythwright's pages, the words at 15 px on 1.68: `prose-size` 15, `prose-line` 1.68,
  `prose-gap` 10.5, `prose-item-gap` 3, `prose-h2-size` 21.75, `prose-h2-weight` 700, `prose-h2-rule` `none`,
  `prose-h3-size` 17.7, `prose-h3-ink` `faint`, `prose-h3-case` `capitals`, `prose-code-size` 15, `prose-code-head`
  `none`, `prose-table-width` `full`, `prose-table-size` 14.1, `prose-table-lines` `rows`, `prose-link-ink` `text`,
  `contents-title-size` 11.5. Compact prose keeps its own headings.
- A primary button, `mg-button primary`, for the one main action of a view (gap 40): the look's accent and the ink on it,
  at the control height. The demo's New order draws Cancel and Place the order as kit buttons, the second primary; the
  shots `fields-calendar` and `fields-refused` changed.
- `display-base`: the display type's constant (12 px, as before), so ArgoFab's `16px + 0.9vw` is said by tokens.
- Security (the owner's word: Mythwright is the only authority): `AGENTS.md` says moon glass holds none, draws untrusted
  text and runs an embedded part in a frame of no origin. `test/markup.test.ts` fails any `innerHTML`, `outerHTML`,
  `insertAdjacentHTML` or `dangerouslySetInnerHTML` in `src/` not listed with its reason; the list is empty. The desktop
  chrome's glyphs are made as elements, the gallery's thumbnails are images, and `thumbnailSvg` escapes the app's
  accent. The shot `templates-gallery` changed by a few pixels of the image's drawing.
- The full browser suite found the token table of the Layout longer by `display-base`: the shot `tokens-layout`.
- A test reads every stylesheet so no token's variable is one kept for a colour (the first name tried, `--mg-line`,
  was a line's colour).
- `test/looks.mjs` holds a button at 28 px with its line centred and the text at 1.45 in Mythwright's look, the kit's
  own at 34 px and the font's own, and an app's tokens over the look; `test/prose.mjs` a page's type by tokens and back,
  with the shot `prose-page`.

## 0.46.2 (2026-12-13)

A fault in the fitting stage, found by ArgoFab.

- Fixed: a slide's fit level was only ever raised, so words placed into a slide after it was fitted (a question that
  came after a longer one, or after what stood there first) kept the level fitted for what was there before, a step or
  two too small and cut short. Words or parts placed into the slide now fit it afresh, as if there from the first;
  the "more" a fitted text shows is no reason to fit again.
- The demo's long question has "A shorter question"; `test/framed.mjs` places it into the fitted slide at 1920 by 1080
  and 1000 by 605 and holds its size, height and level to the same words there from the first (it failed before the
  fix at 1920: 24 px at level 2, where 32 px at level 0).

## 0.46.1 (2026-12-13)

A fault in the framed stage, found by ArgoFab.

- Fixed: with `upper`, the foot was a scroll box (0.35.1), so a menu opened upward from it (ArgoFab's agent menu in the
  field's line) was clipped at the foot's top and a press on it landed on the slide beneath. The foot no longer
  scrolls unless the app asks (`footScroll`), and what opens from it stands whole and takes its presses.
- The demo's interview has an agent line under the field whose menu opens upward; `test/framed.mjs` holds it whole,
  every edge reached and a press on an item reaching it (it failed before the fix). The shot `framed-stage` shows the
  line.

## 0.46.0 (2026-12-13)

Prose for messages, a page's contents, and the app's marks (decision 0071).

- `compact`: a message's words, lines closer, no rule under a heading, the full width.
- `Contents`: a document's headings numbered (`1`, `1.1`), each going to its heading as a link in the page does; Hide
  folds the list to Show, by presence.
- `marks`: the app gives what each matches and the element it is drawn as (a mention's chip, a card's link); the words
  are cut where marks match (`marked`) and the app's element drawn, never HTML.
- The type is tokens, matched to Mythwright's client to the half pixel: `prose-size` and `prose-line` (14 px on 1.6, as
  before), `message-size` and `message-line` for compact prose (13 px on 1.45, its 18.85 px line), and `outline-line`
  (1.45): an outline's lines had no line height of their own and took the font's normal.
- An avatar takes the app's own initials or how it makes them (`initials`; `firstWordsInitials` makes them by the first
  two words, `shop-architect-1` SA), and the workspace switcher its tile's text (`tile`) or one letter (`letters: 1`).
- Pure, with tests: `marked`, `contentsOf`, `firstWordsInitials`.
- The demo's Readme has its contents beside it and a compact message with people and cards marked. `test/prose.mjs`
  holds them, with the shot `prose-message`; `prose-readme` and `prose-code` show the contents.

## 0.45.0 (2026-12-13)

A frame as a browser in place draws it (decision 0070).

- A dock group's tab strip is optional: `strip: false` (`withStrip`, `app.stripGroup`) shows its view alone, gone to
  by places, the rail and the keys.
- A rail item may run a command (`{ command }`), standing among the places, and carry a badge: a dot, or a count
  ("99+" past 99), said in its name (`badgeOf`).
- Pure, with tests: `withStrip`, `stripShown`.
- The demo asked `?rail=more&strip=none`: Search among the rail's places, the Inbox with its count, the main group
  with no strip. `test/frame.mjs` in the browser, with the shot `frame-bare`.

## 0.44.0 (2026-12-13)

The frame's first parts for Mythwright's client to look as it does today (decision 0069): avatars, a workspace
switcher and a page head.

- `Avatar`: a picture the app gives, else initials, in three sizes by the look's scales, nearly square or a true
  circle, coloured by the name from the look's eight where asked.
- `AvatarStack`: avatars overlapping, "+N" in the last place where there are more, who is in it said.
- `WorkspaceSwitcher`: a lettered tile, the name in bold, a chevron; a press (click, Enter or Space) opens the app's
  registered menu below it, the keyboard going in and back on Esc.
- `PageHead`: a big title and a line under it, the page's buttons at the right, the body scrolling under a head that
  stays.
- Pure, with tests: `initialsOf`, `colourOf` (as `avatarColour`), `stackOf`, `stackSaid`, `tileLetters`.
- The demo's Handbook (Alt+A). `test/avatars.mjs` in the browser, with the shot `page-head`.

## 0.43.0 (2026-12-13)

An outline's lazy children (decision 0067), as Mythwright's side panel has its workspaces sent.

- A thing may be `lazy`: its children are asked of the source's `load(id)` as it is first opened, once, at once or by a
  promise. Meanwhile a loading line stands in their place, faint (pulsing at full).
- A refusal (a failed promise, its message the sentence) stands in their place in the error ink; Enter or a click on it
  asks again.
- What came is kept: shut and opened again, nothing is asked. A lazy child is lazy in its turn; children the app gives
  itself are its own. A line in place of children is never moved or dropped on.
- Pure, with tests: `withLoaded`, `toLoad`, `placeholderId`, `loadRefusal`.
- The demo's Archive (Alt+Z): years of reports, a month at a time, the oldest year on tape refused once. `test/lazy.mjs`
  in the browser, with the shot `lazy-outline`.
- Fixed: an open branch's chevron turns down. The rule that turned it was less specific than the one that drew it, so
  every branch looked shut; the shots of open outlines show it now.

## 0.42.0 (2026-12-13)

One error ink (decision 0066).

- `--mg-error` draws every refusal, problem and error the kit shows: a field's problem and its border, a refusal under
  a list, a table or a calendar, a failed row, a search's problem, a refused send, a toast's error mark, a column over
  its limit. Each was a red of its stylesheet's own.
- Every look says its own, the same at every tier: the glow look's in the base stylesheet, a quieter red for neutral
  and calm, and Mythwright's looks their `--bad`, dark and light (it was `--mg-bad`).
- `test/ink.test.ts` holds every look to saying it and every stylesheet to no red of its own.

## 0.41.0 (2026-12-13)

An inbox change answered later (decision 0065), which Mythwright's client needs of its daemon.

- `InboxSource.change` may answer with a promise of true or a sentence; a promise that fails is a refusal, its message
  the sentence (`inboxAnswer`).
- Meanwhile the line is drawn as it will be (`pendingLine`): read or unread, saved or not, and going while it is put
  away or done, faint and out of the keys' way.
- A refusal puts the line back, says the sentence on the list and in a toast, and gives the keyboard back to the line.
  Undo goes through the same change, so a refused Undo is said too.
- Pure, with tests: `inboxAnswer`, `pendingLine`.
- The demo's Inbox answers as a server would by the palette's "Answer the inbox as a server would", refusing to put
  away one line. `test/inbox.mjs` holds a line going at once and staying gone, and a refused one coming back with its
  sentence and the keyboard.

## 0.40.0 (2026-12-13)

A view the server shows (decision 0064): table views over a million rows that never load them.

- `pagedSource({ …, view: { countView, fetchView } })` takes the view: a table's filter, sorts, group and words
  (`queryOf`) are asked of the server, which answers how many rows and bands the view comes to and those of a page,
  each row with its place in the source and its number. `source.viewed(view, words)` gives the view, read a page at a
  time (`pagedView`).
- A view the server shows has the shape of one kept on the page (`ViewedSource`): `TableViews` draws either alike, and
  asks the source wherever it offers `viewed`. Such a view is a table; the other layouts need every row.
- Until the count comes the view is one loading row; a count or a page refused is said in the rows and asked again
  after a while. A cell changed goes to the source by its place there, and the view is read again.
- The pager is general (`pager`): `pagedSource` and `pagedView` both read through it.
- Pure, with tests: `queryOf`, `queryKey`, `pagedView` against a stand-in server, compared with the same view on the
  page.
- The demo's Ledger views (Alt+H): a million entries, the views worked out by a stand-in server. `test/serverviews.mjs`
  in the browser, with the shot `serverviews`.

## 0.39.0 (2026-12-13)

A calendar's week and day (decision 0063).

- A view's calendar shows a month, a week or a day (`View.span`), chosen by M, W and D in the calendar or by a row of
  choices in its head; ‹ and › go a month, a week or a day.
- A week or a day is a column for each day with its hours down it. A row whose date says a time stands at it, an hour
  long, rows at once side by side; a row with only a day stands in the day's strip at the top.
- A row is dragged to another day or time (the drag primitive): it lands on the quarter hour under where it was
  gripped, a ghost showing where, at most one write a frame; dropped in a day's strip it keeps only the day; Esc takes
  the drag back.
- Or moved by the keys: on a row, Alt with ← or → a day, with ↑ or ↓ a quarter hour, the keyboard staying on it. The
  keyboard is on a day or one of its rows: ← → a day, ↓ into the day's rows and along them, ↑ back, Enter opens a row,
  Esc back to the day, Page Up and Down a span.
- A move is asked of the source through `change`, in the form the value was written (a day stays a day, a time keeps
  its separator and what followed); a refusal is said under the calendar.
- Fixed: a table's views draw again as the source's rows change, whatever the layout. A calendar or a gallery showed
  the rows as they were when the view was chosen.
- Pure, with tests: `weekStart`, `spanDays`, `spanStep`, `spanSaid`, `whenOf`, `timeSaid`, `movedValue`, `placedByDay`,
  `lanesOf`, `minutesAt`, `moveByKey`, `spanDayStep`.
- The demo's Deliveries (Alt+V), the yard refusing a Sunday. `test/calendar.mjs` in the browser, with the shot
  `calendar-week`; the shot `layouts-calendar` shows the month's choice of span.
- `test/kit.mjs` reads the gliding mark's places with their frames' own times, which the glide is drawn at, not the
  time its script ran: under load that came later by whatever ran first, and one copy in three read a step of 31.5 px
  in a sliver of time.

## 0.38.0 (2026-12-13)

The inventory's tenth step, second part (decision 0062): prose.

- `Prose` draws Markdown in the kit's type: headings with anchors, paragraphs, quotes, lists and task items, code
  fenced and indented, rules, pipe tables with their alignment, footnotes, and links inline, by reference and bare.
- Nothing written in the text becomes markup. `parseMarkdown` reads it into plain values, drawn element by element:
  HTML stays text, and a link leads only to http, https, mailto, the same site or a place on the page (`safeHref`,
  any other scheme refused however its letters are spelled or split).
- An image is fetched only where the app's `resolveImage` gives an address the page may load (its own, a `blob:`, a
  picture's `data:`); else its words stand in. The kit fetches nothing.
- A link to a place in the page takes the keyboard to its anchor and leaves the address, which is the app's places',
  alone. Anchors begin with the document's `id`; a footnote's number goes to its note and the note's ↩ back.
- Code has its language, Copy (a button by the keys, which says what it did) and a plain highlighter's marks in the
  look's colours: comments, strings, numbers, keywords, types, punctuation, tags and attributes, by a few rules for
  each family of languages (`highlight`); a language it does not know is plain.
- A task item is ticked only where the app takes it (`onTask`).
- Pure, with tests: `parseMarkdown`, `parseInline`, `plainOf`, `safeHref`, `slugOf`, `highlight`, `knowsLanguage`,
  `codeLines`.
- The demo's Readme (Alt+D), its tasks written back into the text. `test/prose.mjs` in the browser, with the shots
  `prose-readme` and `prose-code`.
- `test/vim.mjs` puts the pointer in one place before its shot. Left where the page began, it stood over the edge
  between the panes in one run and not in another as the panes settled, and the edge is lit when hovered: one copy in
  three differed.

## 0.37.0 (2026-12-13)

The inventory's tenth step, first part (decision 0061): Mythwright's client's looks, and a look's scales.

- Three looks more, `grid-iron`, `rose-pine` and `tokyo-midnight`, carried over colour for colour from the client's
  lists, each dark and light, solid at every tier. Light is `data-light` on the root (`applyLight`), said as `system`,
  `light` or `dark` (`isLight`); the system's change is followed while the page is open.
- The scales are layout tokens: `size` (`--mg-size`), `density` (`--mg-density`), `round` (`--mg-round`) and
  `letters` (a choice whose variable is a stack of letters the system has; a choice token may now set a value of its
  own for each name, `values`). `--mg-tall` is size times density.
- Every size of text in the kit is written times `--mg-size`, the heights of rows and controls times `--mg-tall`, and
  the padding of rows, cells, controls, tabs, menus and fields times `--mg-density`. As usual each comes to the same
  pixels, so every baseline holds. `test/corners.test.ts` fails on a size of text written as pixels alone.
- `--mg-radius` and `--mg-radius-small` are 2 px and 1 px times `--mg-round`, 1 as usual: corners stay nearly square,
  `square` is 0, and the client's own corner (7 px) is the word `round`.
- The windowed table's rows are as tall as the look draws them (`useRowHeight`, read again as the root's style
  changes); the outline measures its own lines for a drag. Hover fills go through `--mg-hover`.
- `wearLooks(app, { theme })` keeps light or dark and the look's words as settings, with a palette command for each
  choice, worn through the tokens; `LookSettings` draws them a row of choices each.
- An immediate panel's choice of five or more is a list that opens (the kit's `Select`), not a row of segments that
  would not fit the panel; the demo's Line panel chooses among the six looks so.
- Fixed: a table scrolled before its first size came was pulled back to its chosen row as the size came. The chosen
  row is kept in sight as the table changes size only where it was in sight.
- Pure, with tests: `lookTokens`, `lookRefusal`, `lookSaid`, `wordOf`, `rowHeight`, `scaleOf`, `isLight`, `hasLight`,
  `applyLight`.
- The demo's Help and settings: the six looks, then light or dark, letters, size, density and corners.
  `test/looks.mjs` in the browser, with the shots `looks-rose-pine` and `looks-grid-iron-light`. `test/graph.mjs`
  goes round the six looks and waits for the graph drawn in the new look's ink, not a fixed 300 ms. The shots with the
  Line panel in them show its list of looks.
- `test/inspect.mjs` bounds the display's fade by the layer's own frames as well as the page's: the display advances
  in the layer's frames, which wait on the GPU (decision 0051), and one copy in three found the fade a frame late.

## 0.36.1 (2026-12-13)

The kit's check measures a glide's step by time (decision 0050).

- `test/kit.mjs` holds a glide whose segment grows half way to its step in a 60th of a second, not in a frame. Under
  load the frames came further apart and a smooth glide covered 34.6 px between two, failing one copy in three. Three
  copies at once now pass, at most 25 px a 60th of a second.
- Every check passed in three copies at once on 0.36.0 but this one. The remount check's crowd (six copies, twice)
  passes 12 of 12.

## 0.36.0 (2026-12-13)

The inventory's ninth step, fifth part (decision 0060): a settings page.

- `addSettingsPage(app, { dialog, path })` shows a registered dialog's sections as a whole page, beside the dialog
  that shows them over the page. It registers a view and its routes, and the sections are the dialog's own
  (`app.dialogs.addSection`).
- The sections are listed down its left, as the dialog lists them, with the chosen one's mark gliding. ↑ ↓, Home and
  End go along them, and the chosen one is drawn beside them under its own heading.
- Each section has an address under the page's (`/settings/keys`, the first section the page's own). Choosing one is
  a step of the tab's walk, so Back and Forward go along the sections, and an address opened by itself shows its
  section.
- Pure, with tests: `sectionChosen`, `sectionAddress`.
- The demo's Help and settings as a page (Alt+Shift+S). `test/settings.mjs` in the browser, with the shot
  `settings-page`.
- `test/remount.mjs` sees the bubbles moving over three frames the layer drew, not over a fixed 250 ms that a loaded
  machine could fill with no frame of it. It had failed one copy in three.

## 0.35.1 (2026-12-13)

The framed slide stage gets what ArgoFab's carousel still drew with its own CSS (decision 0059).

- `firstLine: { share, gap, from }`: the first line is measured from a share of the window and a gap under an element
  above the stage, the lower of the two. It is measured again as either changes size and as a token is applied.
- `upper`: the upper part's height is held, so the field in the foot stays where it is as a remark under it comes and
  goes.
- `navAt="between"` puts ‹ and › midway between the first line and the foot's top. `footWidth="page"` makes the foot
  as wide as the page.
- New tokens: `page-margin` (the page's margin outside ‹ and ›, and either side of a page-wide foot), and
  `display-min` and `display-vw` (`.mg-display`'s smallest size and its growth with the window, beside `display-max`).
- Fixed: `FitText` read its own size only when it was not fitted. A slide arriving already fitted, or a question drawn
  anew on one, was set at 0.86 of 1em, not of its own size. It now reads its own size at every level.
- Fixed: the stage's ← and → no longer act on a press that a part of a slide already answered (`defaultPrevented`),
  so a grid inside a slide needs no `stopPropagation`.
- Fixed: the kit's buttons say `type="button"`. A `Segmented` inside a form submitted the form on every choice, as
  did the transport's, the rail's, the tab strip's and an immediate panel's buttons.
- Pure, with tests: `firstLineAt`, `stageHears`.
- The demo's Layout frames its stage by these choices (a head above it, Foot held, Nav between, Foot: page, a remark
  under the field), and its long question has a grid of choices and Ask it again. `test/framed.mjs` in the browser,
  with the shot `framed-stage`. The shots `tokens-layout` and `tokens-words` show the head and the new tokens.

## 0.35.0 (2026-12-13)

The inventory's ninth step, fourth part (decision 0058): a drawer for each tab, the side peek.

- A tab shows one thing more at its right without leaving where it is. `peekLink` opens it and `app.peeks` keeps one
  for each tab. The tab's view narrows beside it, and the address stays the tab's.
- A place linked inside the peek is a step of the peek's own trail. ‹ and › (Alt+← and Alt+→ in it) go along that
  trail, which keeps its last 20 steps.
- Open as a tab (Ctrl+Enter) and Close (Esc) are commands of the new `peek` context. The keyboard goes in as the peek
  opens and back to its link as it shuts. Each tab's peek is kept while another tab shows, and shut with its tab.
- What it shows is drawn as its tab would draw it. `usePlace`, `useKept` and `useUnsaved` read the peek's address
  (`InPlace`), and `ViewBody` is its own module.
- Pure, with tests: `peekOpen`, `peekStep`, `canPeekStep`, `peekShown`, `peekWithout`, `Peeks`.
- The demo's Dealers: Peek beside each dealer. `test/peek.mjs` in the browser, with the shot `peek-open`.

## 0.34.0 (2026-12-13)

Tokens of words (decision 0057): what ArgoFab's look.toml says in words goes through the same apply, refusal and last
good value as the numbers.

- `app.tokens` takes three more kinds beside the numbers: `text` (a line, or lines), `list` (lines of text) and
  `choice` (one of a few names). Each is checked on its own and refused in a sentence that names what it takes:
  `"backdrop" is one of "bubbles", "flowers" or "none" (by default "bubbles"), not "Bubbles"; did you mean "bubbles"?`
- A list is copied and frozen as it is taken, and the same list again changes nothing. A text or a choice may set a CSS
  variable (a CSS string, or the name).
- `text`, `lines`, `choice` and `number` read a token as its kind; `get` reads any. An app's own token must start at a
  value it takes.
- Pure, with tests: `definedRefusal`, `sameValue`, `cssString`; `tokenRefusal` and `cssValueOf` for the new kinds.
- The demo's Layout: the first slide's line, the examples under it (the first the field's hint) and what stands behind
  the stage are tokens of words. The bubbles page's `front-line`, `front-examples` and `backdrop` change its front
  screen and its scene.
- `test/words.mjs` in the browser, with the shot `tokens-words`; the shot `tokens-layout` shows the new tokens.
- `test/kit.mjs` waits for what it names: the dialog's next section by its state, and the Segmented's glide seen half
  way along by its own clock. Under load a frame came after the whole glide had run, and the section was read 150 ms
  after ↓; each had failed one copy in three.
- `test/motion.mjs` waits for the drawer to be shown, not a fixed 500 ms, and reads the tab mark's glide as the click
  makes it, not a frame on. It had failed one copy in three.
- The demo's later views' styles are in `demo/views.css`.

## 0.33.1 (2026-12-13)

A view opened by a command never takes the keyboard from a palette opened since (decision 0056). `test/search.mjs`
had failed now and then; ten copies at once failed 9 of 20 runs.

- `app.openView` gives the view the keyboard in its next frame. Under load that frame came up to half a second on,
  after the check had opened the palette or the search and begun to type. The keys after it went to the view: the
  board's card took "open view" and the palette's Esc, the Parts table took a search's last letters.
- `focusLater` gives a focus asked for a frame ago only where the keyboard still is where it was, or nowhere, and
  never out of a modal open now. Pure, with tests: `mayFocusLater`.
- `test/search.mjs` opens a view and the palette in one frame and holds the keyboard to the palette. Ten copies at once
  pass 20 of 20.

## 0.33.0 (2026-12-13)

The inventory's ninth step, third part (decision 0055): inbox lines.

- `InboxLines` over an `InboxSource`: a dot while unread, the title and what was said, who and when. Save, Put away and
  Done fade in over a line's end.
- Read on sight after 800 ms. A line marked unread by hand stays unread until it is opened or marked read.
- Keys: ↑ ↓ (j k), Home, End and Enter. r reads or unreads, s saves, e puts away and d marks done, the last two with
  Undo. The keyboard moves at once, so keys pressed quickly go on from where the last left.
- The list holds still while the pointer is on the inbox: what came is counted at its head ("2 new lines") and shown by
  a press. A line taken away elsewhere stays faint in its place. A refusal is said on the list.
- Pure, with tests: `heldOrder`, `seenLong`, `readsBySight`, `inboxStep`, `changeOfKey`, `changeSaid`, `waitingSaid`.
- The demo's Inbox (Alt+Q), and "A line arrives in the inbox" in the palette.
- `test/inbox.mjs` in the browser, with the shot `inbox-lines`.
- A gliding mark measures its row in the row's own pixels, as an ancestor's transform scales it. A dialog opened while
  still scaling in had its section bar rest about a pixel short of the chosen section (`glideTo`'s `scale`). Under
  load, `test/glides.mjs` had failed one copy in three; six copies twice now pass 12 of 12.

## 0.32.1 (2026-12-13)

The shots check's Line panel, scrolled now and then, found and fixed (decision 0054).

- `?still` keeps the demo's shell in its place from the first frame. It had slid up 8 px over 700 ms as it came in.
  Under load, a check pressed a button while it slid. Playwright, finding the button not stable, tried again with a
  forced alignment that scrolled the Line panel. Ten copies of `test/shots.mjs` at once had failed 17 of 20 runs.
- The kit's tooltip shows no name while a pointer button is held. A tab dragged over the others had one's name come up
  under it, which was the next failure in the same crowd. Ten copies now pass 20 of 20.

## 0.32.0 (2026-12-13)

An outline an app keeps (decision 0053), so a column of steps such as ArgoFab's is the kit's `Outline`.

- `expanded` and `onExpanded`: the branches open, kept by the app (folded once at a moment of its own, then the
  person's choice kept); without them the outline keeps its own, as before, and still tells `onExpanded`.
- `show`: the tools (Expand all, Collapse all), Pinned and Recents each optional, shown by default.
- A line's own `mark`, `count` and `state` (`is-<state>`, `data-state`; the kit draws done, now, in view and later).
- `current`, else the first line `now`: `aria-current`, and a dot on a folded branch holding it.
- Pure, with tests: `currentOf`, `holding`, `foldedHolding`, `toggled`.
- The demo's Steps (Alt+Y): Approve folds Initial setup once; Next step moves the step now.
- `test/steps.mjs` in the browser, with the shot `steps-outline`; `test/outline.mjs` holds the outline as it was.

## 0.31.0 (2026-12-13)

Layout tokens an app loads from data and applies while it runs (decision 0052): what ArgoFab tunes live from its
look.toml, now the kit's.

- `app.tokens`: `apply(values)` checks each value on its own. One taken is set on the page's root at once and told to
  listeners; one refused is said in a sentence and keeps its last good value. `{ whole: true }` reads a whole look, and
  what it does not name goes back to its default. Also `define` for an app's own, `get`, `set`, `values`, `reset`,
  `listen`.
- The kit's thirteen tokens: `slide-ms`, `stage-first-gap`, `stage-first-share`, `stage-field-gap`, `nav-gap`,
  `content-width`, `fit-cramped`, `fit-lines`, `clamp-lines`, `display-max`, `backdrop-density`, `backdrop-speed`,
  `backdrop-pops`.
- `SlideStage` framed (`column`, `nav`, `names`, `fit`, `foot`): the content column, the first-line inset, ‹ and ›
  outside the column, still on every slide and put away at an end, and a field under the stage. A slide too tall has
  its `FitText` a step smaller, then cut short with "more"; a token applied fits it afresh.
- `Clamped`, a long text cut short with more and less. `.mg-display`, the display type at most `display-max`.
- `<Backdrop tokens>` lays the backdrop tokens over its scene, taken in place; scenes have `remake`.
- The slide stage is clipped, never scrolled. A focus or a click on a slide drifting in scrolled it sideways for good,
  every slide then 24 px off.
- Pure, with tests: `KIT_TOKENS`, `checkTokens`, `tokenRefusal`, `cssValueOf`, `tokensCss`, `backdropOptions`,
  `fitNext`, `navOf`.
- The demo's Layout (Alt+T): a look applied whole from a box by Ctrl+Enter, every token's value, and a framed stage.
  The bubbles page has `moonglassBubbles.tokens`.
- `test/tokens.test.ts`; `test/tokens.mjs` in the browser, with the shot `tokens-layout`.

## 0.30.2 (2026-12-13)

The backdrop never leaves the GPU a backlog (decision 0051). On a slow or busy GPU, a layer put up again could show
nothing, and the page no frame, for up to two seconds.

- Each rung's device marks a frame's work and says how many marked frames the GPU has not finished: `fence()` and
  `inFlight()` (WebGL2's fences, WebGPU's `onSubmittedWorkDone`, none on the 2D canvas).
- The layer draws no frame while two of its own are still on the GPU (`mayDraw`). Under load, a software GPU was 0.6 to
  1.6 s behind the layer, and is now 17 to 83 ms behind. `stats()` says `inFlight` and how many frames it `waited`.
- A device the layer lets go is disposed once its frames are done, or after two seconds (`letGoNow`), and a WebGL2
  context is lost on purpose, not left to garbage collection. Before, the browser's GPU process spent 1.2 to 1.4 s
  waiting on the backlog, with no context made and no frame of the page shown meanwhile.
- Pure, with tests: `IN_FLIGHT`, `mayDraw`, `LET_GO_WITHIN_MS`, `letGoNow`; a WebGPU device's frames counted.
- `test/remount.mjs` holds the layer to its own frames: device had within a second (now 20 to 30 ms; before, 1 to 2 s),
  then a frame drawn whenever one was due unless the GPU still had two of its own, four drawn and the bubbles moving. It
  says how many frames were held for the GPU, and never gives the GPU a third. A software GPU shared by three browsers
  takes about a second over a new context's first frames, which is the machine's time, not the layer's. The WebGL2
  dialog step had failed in all three copies of the full check.
- Vim mode turned off: a key typed into a box before the frame in which the box lets go of Vim's letter is typed after
  that letter, not over it. Under load, `test/vim.mjs` had failed in all three copies.
- The bubbles demo's knobs say how many frames were held for the GPU.

## 0.30.1 (2026-12-13)

The inspector's check waits for what it names (decision 0050): it failed one copy in three, on a page drawing a frame
every 100 to 400 ms.

- `test/inspect.mjs` waits for the display's `locked` and `none` from the press as the page heard it, held to the
  display's own 160 and 220 ms and two of the longest frame gaps; it waited a fixed 300 or 400 ms. Six copies at once
  pass 18 of 18, and the label is checked against all six bubbles nearest the content.

## 0.30.0 (2026-12-13)

The desktop window (decision 0049).

- `moonglass-window` (`desktop/`, a Rust crate on `wry` and `tao`, built offline): a native window for any moon glass
  app. It opens an address (`--url`) or serves a built folder on the loopback (`--dist`) on the same port each time,
  and takes its title and icon from the app (`--title`, `--icon`). It reopens where it was left, keeps one window per
  app id, sends pages of the web to the system's browser and has no network of its own. `--probe` checks it with no
  window shown.
- `desktop/build-windows.sh`: `moonglass-window.exe` from Linux, with `WebView2Loader.dll`, as a folder and a zip.
- The frame's desktop chrome: `isDesktop()`, `desktopChrome()` (drag regions by `data-drag-region`, the window's
  three buttons, the edges to resize by, the safe areas, the window's top claimed for the page) and `DesktopChrome`.
  The kit's `TopBar` is the window's title bar in the window and nothing more in a browser.
- Pure, with tests: `desktopOf`, `askMessage`, `told`, `pressAsk`, `chromeLayout`, `windowButtons`.
- `./check` gains the `window` gate (fmt, clippy and the crate's tests, where there is cargo); `test/desktop.mjs` in the
  browser, with the shot `desktop-chrome`.
- `test/places.mjs` puts the pointer at rest before the shot `places-leaving`: the button it pressed was drawn hovered
  or not, one copy in three.

## 0.29.1 (2026-12-13)

Motion has one source an app can say (decision 0048): on a system that asks for less motion, an app's own "animations
on" now moves.

- `app.setMotion('system' | 'on' | 'off')` and `app.motion` (`system` by default): `on` moves whatever the system asks,
  `off` never moves, `system` follows it. The root carries it as `data-motion-choice`, and `data-motion` says the same
  for the style sheet's tokens.
- Read by presence (`motionFrom`, `calmOf`), the glide, the slide stage (by `data-motion`), the backdrop (its `calm`
  still wins where given) and `applyTier`, which no longer makes an app's `on` calm.
- The demo: Motion as the system says, on or off, from the palette.
- `test/motion.mjs` in the browser, with the system's reduced motion emulated; `test/presence.test.ts` holds `calmOf`.
- `test/remount.mjs` says which part of "drawing" was missing when it fails.

## 0.29.0 (2026-12-13)

The inventory's ninth step, second part (decision 0046): routing and tabs.

- Every view has an address: routes registered in `app.places.routes` (`/dealers/:dealer`, `*rest`), each naming a
  view or making one for each address; `/<id>` for a view with none.
- A tab walks: `app.places.go(address, 'here' | 'tab' | 'apart')`, the place put in the tab's place (`swap` in the
  dock); Back and Forward along it by Alt and the arrows and by the browser's own; Alt+↑ up the breadcrumb.
- `hearAddress(app)`: the address after the bar's `#` (or as the path), each step an entry of the browser's history,
  an address read at the start or typed shown, the page asking before it unloads with anything unsaved. `tabs` or
  `in-place` (one thing at a time where places go, as a web page shows it).
- A place shown again as it was left (its scroll, `data-kept`, `useKept`, the selection of a made place) while its tab
  is open or among the 20 left last.
- A breadcrumb in the tab (`ViewFrame`), from a route's `up` or a place's `?from=`.
- Unsaved changes ask before going on or closing a tab (`useUnsaved`; Stay, Discard them, Save and go, a refusal
  said); Back asks nothing. `app.closeTab`, which the tab strip, its menu and `tabs.close` now use.
- Each workspace has its own set of tabs and walks (`app.places.workspaces`, Alt+Shift+W); `saved()` and `restore()`.
- Pure, with tests: `readAddress`, `writeAddress`, `matchPath`, `fillPath`, `routeOf`, `thingOf`, `walked`, `stepped`,
  `parked`, `opensApart`, `trailOf`, `openedFrom`, `setsTo`, `leavingAsks`, `swap`.
- The demo's Dealers (Alt+R), a dealer's orders and an order's page with its history and notes; two workspaces in its
  menu; `?inplace`.
- `test/places.test.ts`; `test/places.mjs` in the browser, with the shots `places-order` and `places-leaving`.

The owner's word (decision 0047): the chosen one's mark glides by default.

- One mark glides in every tab and section list: the dock's tab strip (the tab showing's surface), a dialog's section
  list (the surface and bar), the table views' tabs (the underline), `Segmented` and an immediate panel's choices.
- Mythwright's feel: 180 ms, `cubic-bezier(0.2, 0, 0, 1)` (was 280 ms), held to whole device pixels, at once on first
  paint, with calm motion and at flat. `Glide` takes `axis` (`box`, `x`, `y`); `useGlide(row, class, ask)` for a row a
  part draws itself; pure `markBox` and `snapped`.
- `test/glides.mjs` in the browser.
- A shot is taken once nothing on the page still scrolls (a tab strip scrolls smoothly to its chosen tab): the layouts
  shots, three copies at once, caught one part of the way. The kit check reads the slide stage at rest from its moves.
## 0.28.1 (2026-12-13)

The backdrop put up again draws again (decision 0045): turning a background off and on again could leave none.

- A device that cannot build the scene is let go and the rung below taken, on a canvas of its own (a canvas takes one
  kind of context); before, the layer said `none` and drew nothing until the page was read again.
- A device lost within two seconds of being had (as a real GPU may lose one had just after another was let go) takes
  the rung below too; before, the layer asked the same rung again and again.
- A press, a key, a wheel or a touch on the page wakes a layer resting for want of focus, as `focus` does; before, one
  put up while the page said it had no focus (an embedded view, a window that tells none) rested for good.
- `BackdropHandle.canvas` is the canvas drawn now.
- The bubbles demo: Background none (the knobs, and Settings by Ctrl+, with Calm motion), on the page's one frame loop
  as an app's.
- `test/remount.mjs` in the browser: on every rung, put up again three times, calm and the flat tier off and on, and
  from inside a dialog, each drawing within a second; on WebGPU a device lost at once and one that cannot build the
  scene; a layer put up with no focus woken by a key.

## 0.28.0 (2026-12-13)

The inventory's ninth step, first part (decision 0044): the side panel.

- `Outline`, fed through an `OutlineSource`: Pinned and Recents above the tree; Expand all and Collapse all; toggle and
  mark columns (`x` and `m`); a line's buttons fading in over the end of its name (Pin, and the app's own); the twist
  as a chevron, a plus or a triangle; a line moved by Alt and the arrows or dragged before, inside or after another,
  the source asked, a refusal said.
- A group of the dock folds to a strip of its views' marks at its edge with a slide, and unfolds from a mark:
  `fold`, `app.foldGroup`, "Fold or unfold the panel" (Ctrl+\).
- Pure, with tests: `placeOf`, `mayGo`, `moved`, `altMove`, `dropOn`, `dropPlace`, `branches`, `opened`, `nextMark`,
  `childrenOf`, `nodeOf`.
- The demo's Pages (Alt+S) beside the resources.
- `test/outline.test.ts`; `test/outline.mjs` in the browser, with the shot `outline-drag`.

## 0.27.0 (2026-12-13)

The inventory's eighth step, third part (decision 0043): the palette's additions.

- The palette puts the commands run from it lately first (Recently used, then Every command), and of equal fits the
  one used more lately; an app may keep the list (`recent`, `onRecent`).
- `app.searches`: searchers registered by the app, each with its filters and `find`.
- `SearchEverything` (Ctrl+Shift+F): words, "phrases" and `key:value` filters read as typed (`readSearch`), the filters
  as chips, keys and values offered (`filterOffers`, Tab), a filter that cannot be said; what is found grouped by
  searcher, the arrows and Enter to open.
- The demo searches its orders (kind, state, due after, due before) and parts.
- `test/finding.test.ts`; `test/search.mjs` in the browser, with the shot `search-found`.

## 0.26.1 (2026-12-13)

Vim mode's parity with Mythwright's (decision 0042).

- `/` and `?` search, typed in the status line (Backspace, Esc, Enter; Enter on nothing looks for the last again),
  round the ends; `n` and `N` find it again, with counts, in Normal and Visual; `*` and `#` the whole word under the
  caret.
- Ctrl+D and Ctrl+U by half the lines the box shows; `+`, `-` and Enter to the next and last lines' first letter; `}`
  and `{` by paragraph; Delete; the `"_` register.
- Macros and marks are not made: Mythwright's Vim has neither.
- `test/vim.test.ts` and `test/vim.mjs` hold them.

## 0.26.0 (2026-12-13)

The inventory's eighth step, second part (decision 0041): Vim mode.

- `vimKey`, a pure machine of one key at a time on a box's words and caret: Normal, Insert, Visual and Visual Line;
  counts; d, c, y, > and < over motions (h j k l w b e W B E 0 ^ $ gg G f t F T ; ,) and text objects (iw aw iW aW
  i" a" i' a' i( a( i[ a[ i{ a{ ip ap); x X s S D C Y p P J r ~; u and Ctrl+R; `.`; registers (unnamed, `"a`-`"z`,
  `"0`). Ctrl and a letter, Tab, and Esc in Normal with nothing typed are left to the app.
- `hearVim(app)`: off until the setting `vim` is on (or "Turn Vim mode on or off" in the palette); then every
  textarea, and any box marked `data-vim`, starts in Normal. Registers are the page's; a status line at the foot of the
  page says the mode and the keys of a command not yet whole. Turned off, each box lets go of its letter.
- The demo: Help and settings, Settings, "Vim mode in text fields".
- `test/vim.test.ts`; `test/vim.mjs` in the browser, with the shot `vim-visual-line`.

## 0.25.0 (2026-12-13)

The inventory's eighth step, first part (decision 0040): a person's own keys, and F6.

- `HotkeysPage`: every command with its keys, by where they are heard, searched by name or keys. Change records the
  next keys pressed, takes them where nothing clashes and says the clashes first where something does; Put back, Put
  every key back, Export and Import (a sentence for each binding that cannot be read).
- `app.setOwnKeys` and `app.ownKeys`: the person's own layer, kept by the app.
- F6 and Shift+F6 go round the panes (the bar, the rail, the dock's groups, anything marked `data-pane`), the keyboard
  back where it last was in each.
- Pure, with tests: `rebind`, `reset`, `changed`, `clashesOf`, `clashSaid`, `keptFromPress`, `ownToJson`,
  `ownFromJson`, `paneStep`.
- The demo's Help and settings, Keyboard shortcuts, is the page; the demo keeps the keys in the browser.
- `test/hotkeys.test.ts`; `test/hotkeys.mjs` in the browser, with the shot `hotkeys-page`.
- Next, as 0.26.0: Vim mode.

## 0.24.0 (2026-12-13)

The inventory's seventh step, third part (decision 0039): charts of several series.

- `Plot`: series as lines, bars side by side, stacked bars or a scatter, in SVG, on a linear scale from nought (or
  below) in round steps or a logarithmic one between powers of ten. Each series takes one of the look's eight colours
  (`--mg-cat-1` to `--mg-cat-8`, each look its own) and one of four shapes; its legend entry turns it off and on.
- A tip near the pointer; a drag across zooms to a stretch, Reset or a double click goes back; the arrows walk the
  labels when the chart has the keyboard, the values said under it (Home, End, Esc). Series of different units stand
  in panels of their own, sharing the labels.
- Pure, with tests: `axisOf`, `round`, `barsOf`, `stackTops`, `pathOf`, `xOfLabel`, `rangeOf`, `nearestMark`,
  `panelsOf`, `tickSaid`. `Chart`, `Sparkline` and `StatTile` are unchanged.
- The demo's Charts (Alt+C): station times and cars through in two panels, cars each hour stacked by station, and the
  parts' cost against stock scattered on a logarithmic scale.
- `test/plot.test.ts`; `test/charts.mjs` in the browser, with the shot `charts`.
- A fault in the demo: a page that drew its first frame within a quarter second of loading and then nothing more
  (paused, as every check's page is) never said its graphics path, so the tier asked for in the address (`?tier=full`)
  was held to reduced. It says it on its first frame now; the demo's shots were taken again at the tier they ask for
  (on a slower run they had been, now and then, which made them differ). The kit check reads the Segmented's mark once
  its glide is under way, and waits for the slide stage's last slide to come in whole: at the full tier a software
  renderer starts them a frame or two late.

## 0.23.0 (2026-12-13)

The inventory's seventh step, second part (decision 0038): attachments and their viewer.

- `Viewer`: one of several files over the page, with its name, size and place, Previous and Next (the arrows, round
  the ends), a strip of the others, Save and ×. A picture fitted, at 100% (1), zoomed (+, −, 0 to fit) and panned; a
  video or a sound in the browser's player; a PDF in its viewer, or Save; a CSV as a windowed table; text as it is;
  anything else said and offered to save. Esc closes, the keyboard back where it was.
- `Attachments`: chips with a thumbnail or kind, name, size and a bar of how far each has been sent; a click opens the
  viewer among them.
- The composer's chips open the same viewer before anything is sent.
- `OnBody`: something drawn on the page's body wherever it is asked for from.
- Pure, with tests: `viewKind`, `csvRows`, `fitScale`, `zoomStep`, `carouselStep`, `uploadSaid`.
- The demo's Attachments (Alt+U): a drawing, a CSV of parts, a note, a tone, a PDF and a file that cannot be shown, and
  Send them.
- `test/viewers.test.ts`; `test/attached.mjs` in the browser, with the shot `attached-viewer`. The shots check waits for
  the frame that puts the dragged tab's ghost at the pointer, and takes the demo's shot with the pointer off the tabs:
  a tab's tooltip came in partway through it now and then (its baseline had one).

## 0.22.0 (2026-12-13)

The inventory's seventh step, first part (decision 0037): comments on a text.

- `CommentedText`: a text with its commented words marked and a margin of threads beside them, each level with its
  words or just under the one above, the one chosen at its words, none above the margin's top. Choosing words offers
  Comment, as does Ctrl+Alt+M; a click on marked words opens their thread; Show resolved; threads whose words are gone
  stand under the margin.
- `Discussion`: a thread, its comments folded past three ("Show N more replies"), mentions drawn as such, a reply (the
  composer with `@` offers), Resolve and Reopen; what is sent drawn faint at once, refused words back with the sentence.
- Fed through a `CommentSource` (`threads`, `start`, `reply`, `resolve`, `listen`). Pure, with tests: `anchorOf`,
  `anchorNow`, `stretchesOf`, `folded`, `foldSaid`, `mentionsIn`, `strangersIn`, `marginTops`.
- Each composer's offers list has an id of its own (two on a page shared one).
- The demo's Spec (Alt+K): the body line's spec with three threads, a mention of someone not on the project refused.
- `test/comments.test.ts`; `test/comments.mjs` in the browser, with the shot `comments-margin`. The answered check says
  why copies were left out (none free, or too few frames drawn while followed).

## 0.21.0 (2026-12-13)

A view's layouts and colours (decision 0036), as 0.20.0 said.

- A view says its `layout` (table, gallery, list or calendar), the field cards are titled by, the date a calendar
  places rows by, and `colours`: rules each with one of eight tints, the first a row keeps to winning.
- `Cards`: a gallery of cards as many as fit across, or a list of one a line, bands as headings, only the lines in
  sight drawn; the arrows, Home, End, Enter; rows chosen as in a table.
- `CalendarView`: six weeks from Monday, three chips a day then "+N more"; a day, a week and a month by the keys;
  Enter lists a day's rows; a chip opens its row.
- Colours drawn on a table's rows, cards and chips (`--mg-tint-*`); `viewedSource` gives `colourAt` and `shown`.
- `TableViews`: Layout, Titled by and Placed by pickers, + Colour, and `onOpen` and `today`.
- The demo's Orders: Cards (a gallery grouped by model) and Due (a calendar), coloured by state; the orders' due is a
  date column.
- `test/layouts.test.ts`; `test/layouts.mjs` in the browser, with the shots `layouts-gallery` and `layouts-calendar`;
  the Orders' shots taken again with the new tools. The fields check names New order's select alone (the views' Layout
  is a select too), and the inspect check pops only a bubble grown whole with a while to live (one still growing is not
  popped: it failed once in three copies); the bubbles' probe says `grown` and `left`.

## 0.20.1 (2026-12-13)

The graph laid out in a worker (decision 0035, superseding 0032).

- The layout is one kit with nothing outside it (`graphLayoutKit`), on arrays; a worker is made from its own text, so
  the page and the worker lay a graph out to the same places, to the last bit, and as 0.19.0 did. It is about three
  times as fast a step.
- `GraphCanvas` lays out in a worker where one can be had, the page drawing the places it sends; on the page where
  not (none, refused, failed part way, taken up from where it got). `worker={false}` asks for the page; `onSettled`
  tells the places once settled; the surface says `data-layout` and why.
- Measured: at 8,000 things a frame every 16.9 ms in a worker, against 33 ms on the page; at 2,000, 16.6 ms either
  way (`node test/graph.mjs --measure`, the demo's `?graph=8000`).
- `test/graph.test.ts` and `test/graph.mjs` hold the same places in a worker, on the page, refused and failed.

## 0.20.0 (2026-12-13)

What 0.18.0 left out of a table (decision 0034).

- A grouped view numbers its rows of data only: the bands' headings are no longer counted (a fault). A table source
  may say `numberAt`, `bandAt`, `loading` and `failed`; `viewedSource` gives `numberAt` and `sourceAt`.
- Rows chosen: a click on a row's number toggles it, Ctrl or Cmd and a click any row, Shift and a click the range;
  Shift and the arrows, Shift+Space, Ctrl+A and Esc by the keys (new table commands, listed and rebound). `TableView`
  takes `picked` and `onPick`; `TableViews` keeps them, letting them go when the view or the search changes.
- What may be done with rows chosen is registered: `app.rowActions` (`RowAction`: a name, the tables it is for,
  whether it fits the rows, `run` answering yes or a sentence). `BulkBar` offers them, by presence, and says the
  answer as a toast.
- `pagedSource`: a big source read a page at a time, sixty pages kept, rows not yet come drawn as loading, a page that
  failed said in its rows and fetched again after two seconds by itself.
- `pressOf` keeps Shift with Space (`shift+space`): a binding of `space` no longer hears Shift+Space.
- The demo: the Orders' bar offers Mark shipped and Put on hold (refused for an order shipped); the Ledger (Alt+J), a
  million rows from a server that takes 150 ms a page.
- `test/picking.test.ts`; `test/rows.mjs` in the browser, with the shot `rows-chosen`.
- Next, as 0.21.0: gallery, list and calendar layouts of a table's views, and conditional colour.

## 0.19.1 (2026-12-13)

ArgoFab's check in four copies at once (decision 0033).

- A bubble's way out must lead out: a way kept that runs along the content's edge, gaining less than half of each
  pixel it goes, is chosen again. A large bubble caught under wide content (a window made small) went the length of
  the content at the same depth; it now leaves by the near side. The layer was running throughout: rest was not the
  cause.
- A layer resting because the window was left still keeps content clear: a change of the places that puts a thing in
  the room kept wakes it for 1.5 s, and it rests again. Scenes answer `clearInside()`.
- `test/regions.test.ts` and `test/backdrop.mjs` hold both.

## 0.19.0 (2026-12-13)

The inventory's sixth step (decision 0032): the graph.

- `GraphCanvas`, fed through a `GraphSource` of plain data (things with a label and a kind, and links), knowing nothing
  of where it comes from. Laid out by forces a few steps a frame in `app.frames`, the same each time, then still: no
  frame is asked for at rest.
- A navigable surface: zoom, pan and fit by the keys every surface has; the arrows choose the thing nearest the middle
  and then go along its links, F frames it, a click chooses, Esc lets go, Enter or a double click opens. Pointing lights
  a thing and its neighbours; labels never cover one another; kinds are toggles beside a search and a count.
- Pure, with tests: `placesOf`, `layoutStep`, `strengthAt`, `neighboursOf`, `linkedToward`, `onScreen`, `hitAt`,
  `labelsPlaced`, `kept`; 8,000 things a step in about 32 ms.
- The demo's Graph (Alt+L): stations, parts, suppliers and cars.
- Lines and words are drawn in the look's own ink, and drawn again when the look changes.
- `test/graph.test.ts`; `test/graph.mjs` in the browser, with the shot `graph-chosen`.

## 0.18.0 (2026-12-13)

The inventory's fifth step (decision 0031): a table's views.

- A view is data: a filter of rules joined by all or any and nested, sorts, a group into bands, hidden columns and
  their order, shared or private. `viewedSource` shows it as a table source; a change goes to the source's own row.
- `TableViews`: the views as tabs with their menu (rename, duplicate, share, remove), a search, chips for the rules,
  sorts and group (+ Filter adds a rule), and a column head's menu (sort, group, filter, move, hide, show every column).
  A change to a shared view is a draft for you only until Reset or Save for everyone.
- `TableView` takes `headMenu` and draws a band's heading across a row; `Popover` is exported from the fields.
- The demo's Orders: All orders and Coupes shared, By state one's own and grouped.
- `test/views.test.ts`; `test/views.mjs` in the browser, with the shot `views-grouped`; the menus check's `toast` shot
  taken again, the Orders it shows now with its views. The shots check names the dock's tabs alone, since a view's
  tabs are tabs too.

## 0.17.0 (2026-12-13)

The inventory's fourth step (decision 0030): a board, and the drag primitive.

- `Board`, fed through a `BoardSource` of plain data (columns as statuses, with limits and a done column; cards with a
  kind, labels, who has them and what they wait on), knowing nothing of where it comes from. A move is shown at once
  and asked; refused, the card goes back and the sentence is said.
- Each column draws only the cards in sight; the keyboard through the cards, Enter opens, Alt and the arrows or `m` and
  a column's letter move; the pointer drags with a ghost and a drop line, Esc calling it off. The app's face and class
  names, or the board's own face.
- `src/core/drag.ts`: `dragging`, `dropIndex`, `listAt`, `moveItem`, `reorderKey`.
- The demo's Board (Alt+B): 311 orders in five columns, refusing a full column and an order shipped before what it
  waits on.
- `test/board.test.ts`; `test/board.mjs` in the browser, with the shot `board-drag`.

## 0.16.0 (2026-12-13)

The inventory's third step (decision 0029): the composer sends as a conversation does.

- `offers`: `@` anywhere and `/` at the start ask the app for offers (people, agents, commands), listed above the
  field; ↑ ↓, Enter or Tab, Esc.
- `clearAtOnce`: out of the field the moment it is sent, once only; `onSend` answering `false` or a refusal sentence
  puts the words and files back with the sentence as an alert. `Sending` draws a sent message faint with "Sending…";
  `Outbox` keeps what is on its way.
- `recall`: ↑ in the empty field recalls what was sent. `Typing` says who is typing.
- The caret is put where new words end as they are drawn, before the next key (a recall or an offer taken while one
  types on no longer moves it).
- The demo's Notes: @ people and an agent, / the app's commands (one sent is run), faint sending, a refusal, typing.
- `test/composer.test.ts`; `test/sending.mjs` in the browser, with the shot `sending-offers`.

## 0.15.0 (2026-12-13)

The inventory's second step (decision 0028): fields and pickers, the kit's own, never the browser's.

- `Field`: a label, the control (given its id, `aria-describedby`, `aria-invalid`) and under it the sentence that says
  what is wrong (a server's refusal, as an alert) or a hint; `FieldGroup` turns fields off together.
- `Select` (a select that looks like a field, by the arrows and letters), `TagBox` (offers as one types, Enter or a
  comma adds, Backspace takes the last), `DateField` (typed as ISO, day first or a word, a calendar by Alt+↓ moved by
  the arrows and PageUp and PageDown) and `ColourField` (hex, or a square moved by the pointer or the arrows, a hue
  slider and swatches). Every popup opens below its field by presence and takes the keyboard.
- Esc in a menu or a field's popup closes it before the dialog it is in.
- The demo's New order (Alt+O): each field, a refusal under the field it concerns, then the order placed with a toast.
- `test/field.test.ts`; `test/fields.mjs` in the browser, with the shots `fields-calendar` and `fields-refused`.

## 0.14.0 (2026-12-13)

The first step of the inventory's order (decision 0027): the shared parts every later surface uses.

- **Menus** (`app.menus`): registered by name, opened on anything that says `data-menu` by a right-click, Shift+F10,
  the menu key or a long press; submenus, typeahead, the keyboard throughout, by presence, kept inside the window, and
  no key reaching the app while one is open. Every dock's tab has a menu: close it, close the others, move it.
- **Toasts** (`app.toasts`): a corner stack with one action (Undo), 3.5 s or 7 s, held while the pointer or the
  keyboard is on it, four at most, `role="status"`; and `wait(words)`, the page dimmed while it waits for its server.
- **A native `title`** is moved to `data-tip` as the pointer comes, so the kit's tooltip draws it and the browser's
  never shows (Mythwright's client keeps its titles; `tooltip()` stays).
- The demo: Remove a station toasts with Undo, `server.wait` dims the page, and its About section has a native title.
  A station added or removed now shows in the Line panel's heading at once.
- `test/menu.test.ts`, `test/toast.test.ts`; `test/menus.mjs` in the browser, with the shots `menu-tab` and `toast`.

## 0.13.1 (2026-12-13)

Three things ArgoFab found adopting 0.12.0, and one in the baselines.

- **Eviction goes by the clock** (decision 0025, superseding 0020): a frame's whole time is integrated (up to a quarter
  of a second), in small steps, held to its speed and never past the edge. Under load, with every frame 80 to 150 ms
  late, a bubble 28.8 px inside the room kept was out after 1.9 to 3.0 s; it is now out in 0.6 to 0.8 s. A bubble moved
  out still keeps its way out until 6 px clear.
- **A glide under way goes on when its segment changes size** mid-move (a mark leaving it as it is chosen): from where
  the mark is drawn, for what was left of the glide (`glides({ …, moving })`, `glideLeft`), never a jump.
- **`SlideStage` keeps each slide by its own key** (`slideKeyOf`), so a slide put before the others leaves the one in
  view and its half-done state where they were; and it says `data-overflowing` while the slide in view is taller than
  it, for fades.
- **What moves is hidden for a shot, not painted over** (decision 0026, superseding 0024): painting the demo's viewport
  over also covered the dialog above it, so the dialog's shot compared nothing of it. The video editor's flat shot is taken with the playhead at the start,
  not where playback left it. The baselines were taken again; every shot check passed in three copies at once.
- The demo's Tour puts a slide before the first, keeps a note on each slide and has a long one that overflows.
- Tests: the clock in `test/regions.test.ts` (out within 1.5 s under 80 to 150 ms frames) and `test/answered.mjs`
  (four late pages at once); the retarget in `test/glide.test.ts` and `test/kit.mjs` (a segment grown half way: at
  most 11 px a frame, 42 before); the keys and overflow in `test/stage.test.ts` and `test/kit.mjs`.

## 0.13.0 (2026-12-13)

- **Every shot is held to a baseline** (decision 0024). Each shot a check takes (the backdrop, flowers, inspector,
  templates, kit and dock checks; 31 of them) is compared on every run with its baseline in `docs/shots/baseline/`, as
  a person sees it: a pixel differs where its colour moves more than 0.1 in YIQ space, anti-aliased edges are forgiven,
  and more than a ten-thousandth of the pixels (at least 24) differing fails the check, writing
  `test/out/<name>.new.png` and `.diff.png`. `--accept` keeps the new shots once looked at; `--shots` still writes the
  plain shots for people.
- What moves by itself is left out: the backdrop's layers are hidden for the shot, every other canvas and what a check
  names are painted one colour in both; shots are taken at rest (fonts in, no caret, transitions at their end).
- `src/check/png.mjs` (PNG read and written with node's zlib) and `src/check/imagediff.mjs` (the comparison), pure,
  nothing downloaded; `test/imagediff.test.ts`.
- The demo takes `?still` (the line paused, nothing built) and `?tier=` (a tier chosen rather than auto), so its
  pictures are the same each time.
- `docs/mythwright-inventory.md`: what Mythwright's client needs from moon glass, what it has, what is missing, sizes
  and an order.

## 0.12.0 (2026-12-13)

The visual layer ArgoFab built for itself, lifted into moon glass (decision 0023; the owner: "moonglass should
essentially handle 99% of what needs to be done with the visual layer"). `docs/parts.md` gives each API.

- **Dialogs, registered**: `app.dialogs.add({ id, title, key, size })` gives a dialog its command (`dialog.<id>`) and
  key; `app.dialogs.addSection(id, { id, title, body, order })` adds a section, listed down its left (↑ ↓, Home, End).
  `Workbench` draws the one open; `Dialog` draws one for state the app keeps. Presence, the keyboard taken in, kept in
  and given back, Esc, its key, the close button and the scrim.
- **One tooltip**: `tooltip(label, key, side)` names a thing; `<Tips />` (drawn by `Workbench`) shows it after 400 ms,
  by presence, beside it and flipped at the window's edges (`tipPlace`), the key as a chip. The kit's own parts and the
  templates no longer carry a native `title`.
- **A gliding mark**: `Segmented` and an immediate panel's choices have one mark that glides to the chosen choice
  (280 ms); `Glide` puts one in any row. ← → choose.
- **The slow motion and a slide stage**: `--mg-motion-slow` (560 ms) and `--mg-motion-slow-ease`; `SlideStage`, a fixed
  stage of top-aligned slides that crossfade and drift, retarget on rapid input, and make a far jump one move.
- **The glass composer**: `<Composer look="glass">`, whole pixels (17 px on a 26 px line, one line 38 px at any device
  ratio), its letters on the line's middle for the page's font (`letterShift`, `--mg-field-shift`), 14 px corners
  (`--mg-radius-glass`, the owner's exception to square corners). Any composer now scrolls only once it is full
  (`data-full`).
- The demo has Help and settings (F1, the rail's ?) with Settings, Keyboard shortcuts, a Tour on a slide stage and
  About; the bubbles demo uses the glass composer.
- `test/dialog.test.ts`, `tooltip.test.ts`, `glide.test.ts`, `stage.test.ts`, more in `composer.test.ts`;
  `test/kit.mjs` in the browser, and the glass in `test/composer.mjs`.

## 0.11.1 (2026-12-13)

- **Nothing chatters by the composer** (decision 0022; the owner: "we still get weird jitters for objects that end up
  near the main composer area"). One rule in a band round each place's edge, from 0.75 px inside the room a thing keeps
  to 2 px outside it (`heldOut`, `EVICT.band`): what of its motion points in is taken away, whatever moves it (flow,
  lift or fall, wind, sway), and the eviction acts only beyond the band's inner edge. Both measure the same distance,
  the outline's reach included. Bubbles and petals the same.
- **A place read off by less than a pixel is no change** (`DEAD_BAND`): a box read again a fraction off (fonts, a focus
  shadow, the field fitting its words) starts no morph, so nothing resting by it is nudged once a second.
- `place(x, y, size)` on the bubbles' and the flowers' probe, for a check or a demo that shows one thing in a known
  place; `jitterClear` in the bubbles demo.
- `test/chatter.test.ts` rests a bubble and a petal against a box read ±0.4 px off for 20 s each; `test/resting.mjs`
  does it in the browser for 10 s against the composer (a bubble) and the heading (a petal).

## 0.11.0 (2026-12-13)

- **Corners nearly square** (decision 0021, the owner's rule: "let's try to avoid these curved borders; they're
  overused in AI apps"). `--mg-radius` is 2 px (was 10) and `--mg-radius-small` 1 px (was 6); `--mg-radius-round`
  (50%) is for circles only (radio and rail dots, slider thumbs, switch knobs) and `--mg-radius-pill` for a switch's
  track only. Every `border-radius` in the kit, the three templates, the demo and the starter goes through them (99
  literal radii replaced); chips, badges, choice tiles and the Prototype label are no longer pills.
- **A selected row is a straight accent bar or a flat fill**: the image editor's layer and history rows, the tree, the
  video editor's effects; no rounded outline round a selected row.
- The templates' thumbnails and the chart's bars are near square.
- `test/corners.test.ts` fails on any literal radius in a stylesheet. Apps that set `--mg-radius` themselves keep theirs.

## 0.10.7 (2026-12-13)

- **A bubble beside the next question no longer turns back** (decision 0020). ArgoFab's sequence (a 1.5 s hold, the
  next question's box appearing just inside a bubble's room, read in the long frame the question mounts in) made the
  eviction take the whole long frame at once and overshoot the edge by 2 to 3 px; let go, the bubble's lift carried it
  back in, and it was moved out again. Now the eviction takes at most 1/30 s of a frame, in 1/120 s steps, never past
  the edge; and a bubble moved out keeps its way out until it is 6 px clear (`EVICT.settle`), nothing of its drift
  carrying it back along it. The flowers the same.
- **The composer's field rounds its height up** (`Math.ceil(scrollHeight)`, and a pixel more where the browser's
  rounded measures still leave it short), so a line of a fractional height never makes it scroll.
- `test/answered.mjs` plays ArgoFab's answer in the browser in many copies at once (on 0.10.6, 2 of 48 turned back; now
  none of 96); `test/regions.test.ts` plays it on the model 576 ways; `test/composer.mjs` holds one, two and three lines
  at a device ratio of 1.25 with lines of 25.5, 22.185 and 20.55 px to fitting without a scroll.

## 0.10.6 (2026-12-13)

- **The image editor's tools and adjustments are options**, so a prototype can match the editor its spec asks for.
  `tools` chooses the rail from twelve, each with its usual key: Move (V), Marquee (M), **Lasso** (L, freehand),
  **Magic wand** (W, like colours round a click on the picture, `{` and `}` for its tolerance), **Crop** (C, a box
  with eight handles and thirds, Enter applies, Esc cancels, Alt+Shift+C uncrops), Brush (B), Eraser (E), **Shapes**
  (U: rectangle, ellipse, line, chosen by `shapes`), **Text** (T, a click places an editable text layer), Eyedropper
  (I), Hand (H) and Zoom (Z). `adjustments` chooses the sliders from brightness, contrast, exposure, saturation, hue,
  temperature, vibrance, levels, curves (a simple midtone curve), blur and vignette; only those listed show.
- **The video editor's effects and transitions are options**: `effects` from ten (sepia, punch, faded film, brighten
  and invert are new) and `transitions` from cross dissolve, dip to black, dip to white, wipe and slide, which now
  work: one given to a clip brings it in over `transitionSeconds`, is marked on the clip and is undone as one step.
- **The spreadsheet's fills and chart kinds are options** (`fills`, `charts`).
- A template's list options are checked by name (`choices` on its info): the names it knows are kept in order, each
  other is said as a problem. `panels` may leave out any panel, as before; the browser check now shows it.
- `src/core/selecting.ts`: the lasso's polygon, the wand's flood fill with a tolerance, the crop's handles and boxes,
  pure, with `test/selecting.test.ts`; levels, the curve and vibrance in `src/core/imaging.ts`.
- `test/templates.mjs` uses each new tool by its key and the pointer, a transition, and each option list; new shots
  `template-image-editor-tools.png`, `template-image-editor-chosen.png` and `template-video-editor-effects.png`.

## 0.10.5 (2026-12-12)

- **A bubble beside content that comes in no longer jitters** (decision 0019). The places kept clear are morphed to
  over 0.35 s instead of jumped to, so a crossfade's many reports come to one smooth move, and the flow goes round
  each place's sweep. A bubble caught inside is moved out gently and one way only (capped at 700 px/s² and 260 px/s,
  slowing to rest at the edge, a 0.75 px tolerance there), towards where the content will be; nothing of its drift
  carries it back meanwhile; inside a moving place's sweep it follows the flow along the nearest edge instead of
  stopping dead. No wobble kicks from places changing or from eviction. The flowers keep out the same way.
- `layer.holdClear(ms)` reads the places once an app's content has come to rest; `watchClear(layer, elements, {
  settle })` tells the layer only after the boxes have been quiet that long.
- `test/regions.test.ts`; `test/backdrop.mjs` slides a panel in beside a bubble and holds it to no jitter.

## 0.10.4 (2026-12-12)

- **The inspector opens on a click** (decision 0018, superseding 0016): hovering a bubble or petal draws nothing and
  shows a pointer; a click or a tap locks the display onto it, and it stays as the thing drifts until a click on empty
  space, Esc, its pop or fade, or its leaving the window. The press is the inspector's alone and only when it hit a
  thing: the composer keeps the keyboard. `inspect: 'click' | 'hover' | true | false` (`click` the default).
- **The label keeps off the content**: tried at 45° to the upper right, upper left, lower right and lower left, then
  straight right and left, leading away from the nearest content first; taken only where it fits on screen as it is,
  12 px clear of the content, its leader crossing none; the short label (header and bar) where the whole fits nowhere,
  the reticle alone where neither does. Steady as the thing drifts: it moves when its place stops fitting, or after a
  second if a clearly better side fits.
- **The leader is thin and grey**: one device pixel, a neutral grey at 55% (`--mg-hud-leader`), no anchor dot; the
  reticle and the label keep the accent.
- `test/placement.test.ts`; `test/inspect.mjs` checks the click, the pointer, the dismissals, the composer keeping the
  keyboard and the label off the content.

## 0.10.3 (2026-12-12)

- **The spreadsheet's cell name box keeps what is typed until Enter.** It showed the selection's name and was put back
  to it at every render, so a render landing between typing a name and pressing Enter (a sheet's tab just chosen, the
  selection told, a resize) put the old name back, and Enter went to the old place. Crowded twelve copies of the
  templates' check at once: six went to A1 instead of B2 after choosing the Assumptions tab ("typed B2, then A1"), so
  10% went into the wrong cell; the earlier flake (a range selected from B7, not B2: Sum 175,100.31, Count 4) was the
  same race. What is typed is now kept while the box has the keyboard; Esc lets it go. Twelve copies after the fix:
  every one passed. `test/templates.mjs` holds it without timing: a name typed, a render forced by a resize, then
  Enter (the old box put "B2:B7" back).

## 0.10.2 (2026-12-12)

- **The video template no longer throws when its preview measures nothing.** With the preview hidden or squeezed to
  nothing (a timeline kept at its width in a small window), the picture's size came out negative and the countdown
  look's `arc` threw ("the radius provided (-1.44) is negative"). The preview now draws nothing in a box too small to
  hold a picture, every look and the frame draw nothing below a pixel, and every radius and font size taken from a
  size is held at nought or one (`atLeast`), so a NaN or negative size never reaches the canvas.
- **Audited the other templates for the same pattern**: the image template's layers (the sun, the clouds, the halo),
  its vignette and its brush dab now hold their radii the same way (and a picture of no size paints nothing, where a
  step of w / 40 along nought would never have ended); the timeline's ruler never sets a canvas width below one.
- `test/looks.test.ts` draws every video look and picture layer at 0×0, 1×1 and negative and NaN sizes against a
  context as strict as a browser's (it failed on the old code); `test/templates.mjs` hides the preview and squeezes
  it to nothing and to a pixel while it plays, with no page error (it reproduced the error on the old code).

## 0.10.1 (2026-12-12)

- **A passer is as faint as asked whenever its middle is over the content.** Its fade reached `passAlpha` only once its
  middle was half a radius inside, so one crossing a thin line of text with its middle barely in was drawn at 0.7 or
  more, and the browser check failed now and then (0.65, 0.72). Crowded: twelve copies at once at 0.9.1 and at 0.10.0
  drew the same, and in every sample the drawn faintness equalled the fade's own aim, so it was the fade, not a lag. It
  now fades from when its disc first touches the content to `passAlpha` with its middle over it; a model test holds
  it, and the check expects `passAlpha` (0.5) within 0.05.

## 0.10.0 (2026-12-12)

- **Editor templates** (decision 0017): playable editors of a known kind to start a prototype from, registered in
  `templates` (`src/templates/`), each its data (panels, dock, options with defaults) and its parts (views, commands,
  keys, menus), drawn in a frame of the bar, its menus, a Prototype label, the palette and the `?` sheet:
  - a **video editor**: a media library of test-card tiles in bins, a preview playing the cut with transport (Space,
    J K L, the frame keys), an inspector, a timeline of V and A tracks where clips are dragged across tracks, trimmed
    at either edge, split with S and deleted, free or rippling (R), sticking to edges and the playhead (N), zoomed with
    the standard keys, and audio meters;
  - an **image editor**: a canvas zoomed and panned, seven tools by their letters (a brush and an eraser that paint,
    a marquee, an eyedropper), layers (order, visibility, opacity, blend, rename), adjustments that change the picture
    (exposure, contrast, saturation, hue, warmth, blur, vignette) with a histogram, and history;
  - a **spreadsheet**: a grid of 1,000 rows drawn only where in sight, a formula bar, sheet tabs, formulas evaluated
    across sheets, copy and paste that move references, fill, AutoSum, formats, the selection's sum, and a chart of it.
- An agent changes a template by its **options**, not its code (panels, title, accent, labels for extra commands,
  track counts, media, a document's size, sheets and cells); one that does not fit is said in a sentence and left
  out. `docs/templates.md` is the guide.
- The **layout as JSON**: `layout()`, `apply(json)`, `reset()`, `listen()`; in a frame it is posted to the page round
  it on each change, and taken back by message.
- **`node scripts/template.mjs <id> --out file.html`** writes a template as one self-contained HTML file in about a
  tenth of a second, to run in a sandboxed frame (`--list`, `--find`, `--options`, `--layout`, `--title`, `--accent`).
- Pure and tested in `src/core/`: `templates.ts` (options, layout JSON, boxes, thumbnails drawn from a layout,
  finding a template by its words), `timeline.ts` (edits free and ripple), `formula.ts` and `workbook.ts` (formulas,
  values and errors, number formats), `history.ts` (undo and redo), `imaging.ts` (layers, adjustments, histogram).
- The templates' page is built into `dist/templates/`; `test/templates.mjs` and `test/sandboxed.mjs` check them, and
  their shots are `docs/shots/template-*.png`.

## 0.9.1 (2026-12-12)

- **The version stays below 1.0** until the owner says otherwise: `./check`'s version gate refuses a major version of 1
  or more (after 0.9 come 0.10, 0.11 and on). Lifting it is a decision entry with the owner's word and removing that
  line of the gate.

## 0.9.0 (2026-12-12)

- **Inspecting a backdrop's things** (decision 0016): hover a bubble or a petal and a targeting display locks onto it:
  corner brackets snapping in, a one-pixel leader from its rim to a compact mono label of its readout, ticks and faint
  scanlines, in the look's accent; it follows the thing as it drifts, flips near the window's edges, says RUPTURE at a
  pop and fades when left. Crisp: every line on the device pixel grid. The layer still takes no pointer: it listens on
  the document, and nothing is inspected over the page's content or a control. A tap shows a thing for three seconds.
- **The readout is the model's own**: a bubble's radius, depth, velocity, age, life used, film mean and thinnest (nm),
  wobble, how and when it ends, and its **structural integrity** = clamp((thinnest − 30 nm) / (fresh − 30 nm), 0, 1) ×
  (1 − life used); a passer is tagged PASSER. A petal's kind, size, depth, spin, openness, fall, drift and descent.
- `inspect` on `mountBackdrop` (on unless false), at full only. A bubble's fate (pop or fade) is now cast as it is
  born, so the time to a rupture is known. `layer.inspected()` says what is shown.
- `test/inspect.test.ts` and `test/inspect.mjs`; shots `docs/shots/inspect-bubble.png`, `inspect-petal.png`.

## 0.8.0 (2026-12-12)

- **Flowers, the second backdrop scene** (decision 0015): `flowers({ palette, density, speed, wind, blossoms, keepClear,
  clearMargin, seed, ground })`. Petals and small blossoms drift and tumble down on the same curl flow round the page's
  content, with a gentle fall, a steady wind and a sway; blossoms open slowly as they fall. Palettes `cherry` (the
  default), `autumn` and `wildflower`; a change of palette recolours those falling. Each petal turns in three
  dimensions and is drawn in its own plane: on WebGPU cupped, veined, glowing through where the light is behind it,
  its edge brightening edge-on; on WebGL2 more simply; on the 2D canvas flat and soft. The same manners and the same
  rule for the content as the bubbles.
- **The demo picks the scene**: `/flowers/`, and a picker with palette and wind on the bubbles page;
  `test/flowers.mjs` checks every rung, the content kept clear, the tiers and the picker.
- **A passer is faint over a thin line of text too**: it fades from when its disc is half over the content and fully
  once its middle is half a radius in (it had needed its middle a radius in, which a passer crossing a single line
  never reached), and its fading follows it closely. The browser check waits until a passer is seen over the content.

## 0.7.0 (2026-12-12)

- **Bubbles wobble** (decision 0014): their surface's two lowest modes (squash and stretch, three lobes) ring when a
  bubble is born, passes close to another, is near a pop or bends its course, and settle in about a second and a half;
  each is squashed a touch along its way. The outline stays within 8% of its radius, and the room kept round the
  content is kept by that bound. Drawn from the deformed outline on every rung; round on the reduced tier and when calm.
- **The film streams**: long, flowing bands, near-white where thick and coloured where thin, drainage streaks running
  down from the top, and the film thinning towards black at the top late in its life, before it pops.
- **Clearer bodies**: the middle nearly clear and the colour at the rim, the upper half showing the bands, a faint
  horizon, and the window again small and upside down low on the right.

## 0.6.0 (2026-12-12)

- **Passers** (decision 0013): now and then one bubble ignores the content and drifts across behind it on the free
  flow, rising faster than the others so it passes rather than lingers, drawn at `passAlpha` (0.5) while over the
  content. They come as a Poisson process a mean of `passEvery` seconds apart (75; 0 for never), one at a time, of
  modest size, chosen so their path crosses the content; none on the reduced tier or with calm motion.
- **Overlapping bubbles no longer draw a dark crescent between their rims.** The bent ground behind a bubble was drawn
  over a wide band of it, erasing a bubble behind where two overlapped (the ground holds no bubble). The bend is now
  only in the rim's band, and bubbles are drawn from the farthest to the nearest (`backToFront`), so two overlap as
  two films do. A drawing fault, fixed in the drawing: no repulsion was needed.
- The bubbles demo takes `?passevery=`; the browser check sees a passer cross.

## 0.5.0 (2026-12-12)

- **Bubbles flow round the page's content and never cross it** (decision 0012). The places kept clear are obstacles
  in the curl-noise field, Bridson's way: the stream function is multiplied by a smooth ramp of the distance to them
  (a signed distance field of rounded rectangles), so the flow keeps no divergence and runs along their edges. A
  bubble keeps its whole disc `clearMargin` (18 px) outside; the lift slides along an edge instead of pressing in; no
  bubble is born in the room kept; one that a moved place finds inside eases out over about a second, or fades if the
  content now covers its middle (taken away at once with calm motion).
- **Fading is off by default** (`clearAlpha: 1`); an app may still ask for it.
- `layer.clearChanged()` says the places moved, beside the read about once a second; `rectsOf(elements, pad)` makes
  the places from elements with their rounded corners, and `watchClear(layer, elements)` tells the layer when one
  changes size (`refresh()` after a new slide). Places are `{ x, y, width, height, radius }`.
- The bubbles demo keeps its question, choices, field and panel clear; `test/backdrop.mjs` checks the content is never
  crossed on every rung, and waits for the reduced tier's extra bubbles to fade instead of a fixed time.

## 0.4.1 (2026-12-12)

- **The demo's tier no longer changes by itself as it opens.** On auto, the demo drew the full look until the line's
  graphics were known (its page said `full`, and auto assumed WebGPU), then dropped to reduced on a machine without
  WebGPU half a second later, which read as `t` being undone. It now says reduced until the graphics are known.
  Crowded twenty copies at once: what looked like a choice overwritten was auto settling; a pressed `t` always held.
  `test/tiers.mjs` (several copies at once) holds it: auto never says full before the graphics are known, and `t`
  pressed while they open, or after, sets full and full holds two seconds.

## 0.4.0 (2026-12-12)

- **Drawers** (decision 0011): a side menu or a sheet over the page from the left, the right or the bottom (and from
  the bottom on a phone's width, `narrowSide`), animated by default: it slides by presence at full, fades at reduced,
  and is instant at flat or with reduced motion. Frosted glass at full where the look has glass, solid at reduced and
  flat (`--mg-drawer-*` tokens, `--look-drawer*` for a look's own). A header slot with a close button, a body that
  scrolls on its own, a footer slot (`size` sets its width, or its height at the bottom).
- **Its manners**: the keyboard goes in as it opens and back to what opened it as it closes, only after it was open (no
  ring on the button after a reload); Tab stays inside while it is modal; Esc closes it, and so does a click on its
  scrim (`scrimCloses`), a click that never reaches what is beneath. Not modal (`modal: false`): no scrim, the page
  usable beside it.
- **Registered by name**: `app.drawers.add({ id, title, side, key, … })` gives it a command `drawer.<id>` and its key;
  `<AppDrawer drawers={app.drawers} id>` draws it, `<Drawer open onClose label>` for an app that keeps its own state,
  `drawerToggle(app.drawers, id)` for its button. The rules are `src/core/drawer.ts`, pure and tested.
- **The demo and the starter have a menu**: Alt+G in the demo, Alt+M in the starter, and a Menu button on each rail;
  `test/drawer.mjs` checks both. A `menu` glyph in the kit's icons.

## 0.3.0 (2026-12-12)

- **A backdrop layer** (decision 0010): `mountBackdrop({ scene })`, or `<Backdrop scene={…} />` in Preact, puts one
  canvas over the whole viewport behind the page's content, passed through by the pointer, and draws a scene on it on
  the graphics ladder, in the app's frames (`frames`) or a scheduler of its own. It follows the page's tier and motion
  as they change: full draws everything at 30 frames a second, reduced fewer and slower at 24 with nothing popping,
  flat nothing (hidden, no frame asked for); reduced motion makes it near still at 4 frames a second. It rests while
  the tab is hidden and after 15 seconds without the keyboard (`restAfterBlur`); `fps` caps it lower.
- **Bubbles, the first scene**: `bubbles({ density, speed, hue, pops, ground, keepClear, clearAlpha, seed })`.
  Realistic soap bubbles that pop up growing from small or drift in from an edge, swirl on a curl-noise flow with a
  little buoyancy, and leave the frame, fade, or now and then pop (a torn rim and a few droplets). On WebGPU,
  thin-film interference over eight wavelengths on a swirling, draining film, a Fresnel rim, a window's highlight and
  a small one opposite, the ground mirrored and bent at the rim; on WebGL2 the same with three wavelengths and simpler
  noise; on the 2D canvas soft gradients with an iridescent rim. `keepClear` names places (a composer's field) that
  bubbles fade behind. The model is `src/core/bubbles.ts`, pure and tested; the manners `src/core/backdrop.ts`.
- **The bubbles demo** at `/bubbles/`: the scene behind a front screen with a glass composer, and a panel for the
  density, the speed, the hue and the tier (each also in the address). `test/backdrop.mjs` checks each rung, the
  tiers, reduced motion, a hidden tab and a window left, and prints what it costs; `--shots` writes
  `docs/shots/backdrop-*.png`.

## 0.2.0 (2026-12-12)

- **Presence** (decision 0009): a thing appearing and leaving, kept in the page until it has left. `src/core/presence.ts`
  decides the phases (entering, shown, leaving, gone) and whether anything moves: the kind at full, a shorter fade at
  reduced, nothing at flat or with reduced motion. `<Presence show kind origin>` wraps one element, `usePresence(show)`
  gives the classes and style for one's own; kinds `pop`, `fade`, `scale`, `slide-left`, `slide-right`, `slide-up`,
  `slide-down`. New tokens: `--mg-motion-enter`, `--mg-motion-leave`, `--mg-motion-ease-enter`, `--mg-motion-ease-leave`.
- **Every overlay of the kit uses it**, and leaves softly however it is dismissed (Esc, a click outside, its button
  again, a choice made): the palette and the shortcuts sheet (the scrim fades, the panel pops), the list of all tabs and
  the composer's + menu (a pop from their button), a pin's dialogue (a pop from its pin). Leaving, a thing is inert. A
  click outside the palette or the sheet gives the keyboard back to what had it (`keepFocus`), as Esc does.
- The palette and the sheet come in at the presence's length (180 ms) instead of the old 420 ms rise; `mg-fade` and
  `mg-rise` are gone. A pin's dialogue on the left is placed by `translate`, not `transform`.
- **The demo's Motion view** (`Alt+M`): every kind, and a dialog and a drawer made with one `<Presence>` each;
  `test/presence.mjs` checks the phases, each dismissal, the reduced and flat tiers and reduced motion.

## 0.1.1 (2026-12-12)

- **Composer**: `end`, drawn in the send button's place, for a step that must come first (ArgoFab's Connect agent).
- **Composer**: Send is its icon in the accent with no fill behind it, lighting up a little when hovered.

## 0.1.0 (2026-12-12)

The first version, everything from the first prototype (2026-12-11) to now:

- **The core, framework-free**: registries, a dock of panels, commands with keymaps in layers and contexts, the
  palette, held keys and Shift with letters, a frame scheduler, one selection, a sim clock, easing, paths, view homes
  and visual tiers (full, reduced, flat) that degrade the look on purpose.
- **A Preact binding**: the workbench, panels in HTML with an immediate-style API, a windowed table that edits in
  place as Mythwright's tables do, a tree, a property grid, charts and sparklines, the rail and top bar, a
  transport bar a host page plays by its sim messages, tab strips and a segmented control, the shortcuts sheet.
- **Navigation for every surface** (decision 0005: keys for every app): zoom, pan, nudge and drag the same in a
  canvas, a page or a board, with the keys every app is given.
- **The composer**: Mythwright's channel composer as a kit part, with + to attach, an inline send, no focus ring
  while typing, and `mayBeEmpty`.
- **Extensions**: one module adding through the registries, file sources and settings, with Google Drive as the
  guide's example.
- **Pins**: comments pinned over any surface, a click to place, a thread at each, resolve to fold away.
- **The graphics ladder** (decision 0008): GPU primitives with native shaders falling back between technologies, an
  effect chain and its Effects view, checked on every rung; three.js for 3D.
- **The starter and the demos**: a vehicle factory demo, the Motorworks and Darkroom rounds that shaped the kit, a
  frame check of the built demo, and tab shots in every look.
