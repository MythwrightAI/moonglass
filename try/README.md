# Try Today beside Next

From the repository root, with the locked dependencies already in node_modules, run

```sh
bash try/start.sh
```

Open [the comparison](http://127.0.0.1:7932/try/). Use a fresh browser profile if you have used these ports for the demo before. Both frames run real demos with sample data. Start over reloads both frames. Each entry is a link you can copy. “Alone” opens that build at full width. “Open the card” assumes a local board on port 7700.

The script builds git archives of a86792f (0.260.0, left) and the local branch `next` (right) with the same local dependencies. It resolves `next` once at startup. Restart to pick up a new commit. The comparison shows the commit and package version that were built. It serves their temporary dist folders on loopback. Ctrl+C stops both servers and removes the temporary trees. If the original rounds still occupy these ports, use `bash try/start.sh 17933 17934` and open http://127.0.0.1:17934/try/ instead.

In a second terminal, run `node try/walk.mjs` with the repository's usual Chromium setup. For other ports pass the full comparison URL, including the trailing slash. Append space-separated card numbers to check a subset. Set SHOTS=1 for screenshots of 188, 229, 243, 245, 254 and 255 under test/out. The walk checks both revisions and rendered content on every link, collects browser errors and exercises selected interactions. It does not exercise every manual step.

## Coverage

The four earlier lists supply 48 entries. Cards 182, 188, 192, 229, 231, 239, 240, 250, 251, 254 and 255 bring the total to 59. New scenes still need to be added by hand.

- 250 shows the actual tool inventory and an update note. Card 256 supplies browser evidence for 250 in `test/listupgrade.mjs`. It checks empty, pending and refused lists across the old app, the unchanged app on Next and the proposed edit. It changes no UI.
- 251 fixed an intermediate regression. Both endpoints show empty lanes.
- 86 is in backlog. Only terminal contracts landed in c8c0910. There is no terminal to show. 227 has no implementation in this range.
- The later round evidence used different starting commits. In particular, 249 predates card titles on the left. For 243 check after typing four lines, as the row starts visible at this baseline. In 236 Escape cancels the new reply.
- The scenes reuse the earlier local comparison fixtures. Where Today lacks a component the scene uses an older control or omits the feature. Actions affect sample data only.


### Workspace

- [200 · The side panel as the classic draws it](http://127.0.0.1:7932/try/#moonglass-200)
- [199 · The fold and the pin drawn as in the classic](http://127.0.0.1:7932/try/#moonglass-199)
- [204 · What folds a group](http://127.0.0.1:7932/try/#moonglass-204)
- [217 · Pictures in a side panel](http://127.0.0.1:7932/try/#moonglass-217)
- [212 · More tabs than fit](http://127.0.0.1:7932/try/#moonglass-212)
- [201 · No orange frame round where you are working](http://127.0.0.1:7932/try/#moonglass-201)
- [182 · Keep typing after moving away](http://127.0.0.1:7932/try/#moonglass-182)
- [208 · Nothing is lit in a menu before you get there](http://127.0.0.1:7932/try/#moonglass-208)
- [241 · An open tip shows its new words](http://127.0.0.1:7932/try/#moonglass-241)
- [221 · A switch that is off can be seen in the light look](http://127.0.0.1:7932/try/#moonglass-221)
- [233 · Red words in a menu can be read in the light look](http://127.0.0.1:7932/try/#moonglass-233)
- [232 · A red line that cannot be pressed looks so](http://127.0.0.1:7932/try/#moonglass-232)
- [206 · A window opened from inside another is whole](http://127.0.0.1:7932/try/#moonglass-206)
- [242 · The button that deletes for good is red](http://127.0.0.1:7932/try/#moonglass-242)

### Conversations

- [211 · A line of the inbox](http://127.0.0.1:7932/try/#moonglass-211)
- [214 · A list that is still loading does not say it is empty](http://127.0.0.1:7932/try/#moonglass-214)
- [202 · Messages stand as in the classic](http://127.0.0.1:7932/try/#moonglass-202)
- [191 · A pinned message says so above its words](http://127.0.0.1:7932/try/#moonglass-191)
- [192 · React from the message toolbar](http://127.0.0.1:7932/try/#moonglass-192)
- [203 · A message box as narrow as a thread](http://127.0.0.1:7932/try/#moonglass-203)
- [220 · No red lines under your words](http://127.0.0.1:7932/try/#moonglass-220)
- [216 · The newest message stays in sight while you write](http://127.0.0.1:7932/try/#moonglass-216)
- [215 · A table in a message has room round it](http://127.0.0.1:7932/try/#moonglass-215)
- [198 · A file and emoji in a reply on a page](http://127.0.0.1:7932/try/#moonglass-198)
- [210 · The box for a comment on a card](http://127.0.0.1:7932/try/#moonglass-210)
- [239 · App buttons in the file viewer](http://127.0.0.1:7932/try/#moonglass-239)
- [240 · Escape just as a file opens](http://127.0.0.1:7932/try/#moonglass-240)
- [222 · A page’s contents stay folded](http://127.0.0.1:7932/try/#moonglass-222)
- [236 · Comments under a line of a change](http://127.0.0.1:7932/try/#moonglass-236)

### Boards

- [188 · The Design board by keyboard](http://127.0.0.1:7932/try/#moonglass-188)
- [205 · One press opens a card](http://127.0.0.1:7932/try/#moonglass-205)
- [235 · A card as a tag, with its title and where it stands](http://127.0.0.1:7932/try/#moonglass-235)
- [251 · Search the example board](http://127.0.0.1:7932/try/#moonglass-251)

### Tables

- [209 · A table reads as in the classic](http://127.0.0.1:7932/try/#moonglass-209)
- [213 · A box to tick at each row](http://127.0.0.1:7932/try/#moonglass-213)
- [207 · Rows you tick stay the rows you ticked](http://127.0.0.1:7932/try/#moonglass-207)
- [218 · A colour on one cell](http://127.0.0.1:7932/try/#moonglass-218)
- [219 · Each view keeps its own column widths](http://127.0.0.1:7932/try/#moonglass-219)
- [224 · Each kind of new view says what it is](http://127.0.0.1:7932/try/#moonglass-224)
- [238 · You see which view of a table is only yours](http://127.0.0.1:7932/try/#moonglass-238)
- [223 · Sort and Filter begin with the column](http://127.0.0.1:7932/try/#moonglass-223)
- [237 · A filter offers only what makes sense](http://127.0.0.1:7932/try/#moonglass-237)
- [234 · You see why a table shows fewer rows](http://127.0.0.1:7932/try/#moonglass-234)
- [225 · “New” opens an empty line to write in](http://127.0.0.1:7932/try/#moonglass-225)
- [226 · The row you opened is marked, and its day has a calendar](http://127.0.0.1:7932/try/#moonglass-226)
- [247 · A switch in a row of a table](http://127.0.0.1:7932/try/#moonglass-247)
- [243 · A table that follows its newest row keeps it in sight](http://127.0.0.1:7932/try/#moonglass-243)
- [231 · How long each step took](http://127.0.0.1:7932/try/#moonglass-231)
- [229 · Read figures in a narrow panel](http://127.0.0.1:7932/try/#moonglass-229)

### Details

- [244 · A long text among a thing’s details](http://127.0.0.1:7932/try/#moonglass-244)
- [245 · Headings in a list of details](http://127.0.0.1:7932/try/#moonglass-245)
- [254 · Team headings and spacing](http://127.0.0.1:7932/try/#moonglass-254)
- [228 · A note beside a field’s name is quieter than the name](http://127.0.0.1:7932/try/#moonglass-228)
- [230 · Words you typed are not lost when you press Apply](http://127.0.0.1:7932/try/#moonglass-230)
- [248 · A list in a narrow place keeps its last column in sight](http://127.0.0.1:7932/try/#moonglass-248)
- [255 · Permissions in a 704 px panel](http://127.0.0.1:7932/try/#moonglass-255)
- [249 · A name you can press is underlined](http://127.0.0.1:7932/try/#moonglass-249)
- [246 · A short list to pick from](http://127.0.0.1:7932/try/#moonglass-246)

### Developer tools

- [250 · Check an app before updating](http://127.0.0.1:7932/try/#moonglass-250)
