# Sessions, collabs, and stream mode

Product spec · [Original brainstorm](new-stream-mode.md)

**Keep the collaboration tree, but stop using it to decide what plays.** Artists can reply to a specific contribution without inheriting every earlier layer. Listeners can put together and share a mix without recording anything.

The first release should prove one experience: a fan joins a live session, finds layers they like, combines them, submits their mix, and hears the host react to it on stream.

## 1. Sessions replace root tracks as the container

Every track belongs to a **session**, including non-loop tracks. A session groups contributions, mixes, participants, and activity. It can have a host and a live stream, but it exists before, during, and after the broadcast.

There are two ways to start:

- **Post a track:** Sterio creates a session implicitly. The track is its first contribution. No session setup is added to the normal posting flow.
- **Create a session:** A host names the session, sets its musical parameters, and invites participants. A starting track is encouraged to give people direction, but is optional and never required in subsequent mixes.

A session can have several independent starting points. The original track is one of them, not a mandatory ancestor. The tree remains a way to browse replies within the session.

### Standard and loop sessions

- **Standard sessions** support regular songs, flexible arrangements, and traditional collabs. Artists can combine compatible layers, but may need to adjust their timing or arrangement in the DAW.
- **Loop sessions** share a fixed duration, tempo/metronome, time signature, key, and musical grid. Contributions preserve the loop boundaries so listeners can swap layers and the host can transition between mixes on the beat.

Loop mode is a property of a session. The collaboration model is shared, but the first release focuses on loop sessions. Extending free mixing to existing tracks depends on audio compatibility, access, and permission to reuse the individual layers.

## 2. What gets created

- **Layer:** An artist's individual recorded part, such as drums or vocals. It can be heard and reused separately from its original backing.
- **Contribution:** A post that introduces new recorded material. Playing it normally reproduces the artist's contribution with their chosen backing mix. A contribution published as a direct reply is a **collab**.
- **My Mix:** A listener's personal working selection of layers and mix settings. Experimenting does not publish anything.
- **Published mix:** A shareable combination of existing layers and their settings, credited to the mixer and the featured artists. It is a distinct type of content, not a new recording or a duplicate of the source layers.

From the same working mix, a user can **Publish Mix** without recording, or **Create Collab** to open the selection in the DAW and record on top. They never need to publish an intermediate mix.

Published mixes can be played, shared, liked, and opened in the DAW as backing for a new contribution. They are eligible for the main feed, but the session activity feed is the place to see every publication. The main feed shouldn't surface every minor variation.

## 3. How the tree and artist credit work

Keep three relationships separate:

- **Started from:** The track or mix the user began with. This history stays intact even if the backing changes. It need not be visible in the UI.
- **Collab on:** The one contribution the artist is directly replying to, if any. This determines placement in the reply tree and who receives a direct collab notification.
- **Features:** The layers actually heard in the published result. These determine artist credit and where the result appears under layer usage, regardless of branch.

A contribution has **zero or one direct parent**. To publish a direct collab, the target artist's own layer must be audible in the published result. Keeping only their backing tracks doesn't count. An independent contribution appears at the session's top level.

Each contribution offers three ways to discover related work:

- **Collabs:** Direct replies.
- **Used In:** Contributions featuring this layer anywhere in the session, including across branches.
- **Mixes:** Published mixes featuring this layer.

### Example: a collab across branches

```text
Late Night
└── Guitar — Rob
    ├── Drums — Anthony
    │   └── Vocals — Sarah
    └── Lead guitar — James
```

Sarah's post plays guitar, drums, and vocals. Duke clicks **Collab** on Sarah's post and records bass.

- If Duke removes Rob's guitar, the result plays drums, vocals, and bass. It remains a direct reply to Sarah.
- If Duke also adds James's lead guitar, the result plays drums, vocals, lead guitar, and bass. It still appears under Sarah's **Collabs** and also under James's **Used In**. It doesn't appear twice in the tree.
- If Duke removes Sarah's vocals, the result can be independent or a direct reply to Anthony's drums or James's lead guitar. Sarah remains the starting point, but doesn't receive a direct collab notification.

## 4. Standard collab flow in the DAW

The default path stays **Feed → Collab → Record → Publish**. The DAW opens with the selected contribution's full mix and sets its own layer as the collab target. If the user just records and publishes, no extra decisions or dialogs are required.

Users can remove or swap any backing layer. **Explore Session** lets them browse, preview, and add individual layers from other branches without leaving the DAW.

When the user removes the target layer:

1. Allow the edit without a blocking confirmation. Update the DAW header from “Collaborating with Sarah” to “Creating in Late Night.”
2. Show a non-blocking notice with **Undo**: “Sarah's vocals removed. This will publish as an independent contribution.”
3. Restore the original target if the user adds it back, unless they explicitly chose a different target.
4. At publication, show the current relationship. If the original target is no longer audible, default to independent and offer eligible contributions still in the mix as alternative targets. Never silently redirect a reply to another artist.

**Restore original backing mix** restores the layers and mix settings present when the DAW opened. It never removes or changes the user's own recordings.

## 5. Session experience

The same screen should support listening, mixing, and recording. Start with three sections and a non-graphical explorer.

### Now Playing

Show the active mix's layers, waveforms, artist names, avatars, and social links. Let users open the current selection in the DAW.

- **Live** follows the host when the session is broadcasting.
- **My Mix** is independent of the host. Users can add, remove, swap, mute, solo, and adjust gain.
- An intentional layer edit while following Live switches the user to My Mix. Returning to Live preserves their personal mix. Host changes never overwrite it.
- Browsing and previewing are temporary. Ending a preview returns to the previous listening context without changing the working mix.

### Explore

- **Collabs** is the default. Begin at the session's top-level contributions, select one to see its direct replies, and keep drilling down. Breadcrumbs let users return to any ancestor and explore another branch. Show what was added or removed when useful, since ancestry no longer predicts the audio.
- **Layers** is a flat, searchable collection of individual parts across the session, filterable by instrument. Users can audition a part on its own or add it to their mix.
- **Mixes** shows published combinations that users can hear, build on, or open in the DAW.

Keep **Collab** and **Use layer** distinct: the former starts from the full contribution as published; the latter takes just the artist's individual part.

### Activity and live playback

Show who posted each contribution, collab, or mix and when. Viewers can submit published mixes to the host's queue. Submissions appear in activity, but the host chooses what plays next. Publishing alone does not put a mix on air.

## 6. Release scope

**First release:** Host-led loop sessions, non-graphical tree traversal, individual layer discovery, Live and My Mix playback, cross-branch recording in the DAW, mix publishing and submission, activity, and artist attribution.

**Later:** Audience voting to guide the host, graphical exploration, broader support for existing non-loop material, cross-session mixing, advanced arrangement tools, and continuous interactive radio.

**Still to decide:** How to protect an existing My Mix when starting a different mix from Live, how to present direct replies to a published mix versus a featured layer, and which existing recordings are eligible for independent reuse.




## Updates/thoughts
- defer create a session until later
- i dont think users should be able to decide what it's published as. like whether its a direct reply and if so to which track. i think it should be an algorithmic determination (like maybe it's a reply to either the track they clicked collab on (if still in the mix) or the highest layer in the mix?)