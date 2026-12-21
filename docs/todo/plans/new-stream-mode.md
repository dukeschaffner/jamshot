



# New Stream Mode

## Overview

I'm thinking of creating a new stream mode for the app. It would be a similar core idea to the current stream mode. It would use loop songs. I think the interface needs to be a more intuitive and user friendly track tree explorer that is not graphical based to start. I like the graphical approach, but I don't think I executed it well on the first attempt. So I want to start with a really good non graphical approach and then maybe add a graphical approach later.


One of the current issues with the app is the forced lineage of tracks. Like say layer 3 on a collab is a drum track and I ONLY want to create a new track collab on that drum layer. right now i can't do that. I think we need a way to allow that. Although I think that needs to be well thought out because there are also pros to the forced lineage, so how to best balance the pros and cons? I also think for this approach, the track tree needs to not tie back to the root track. So basically I want to be able to create a new track tree (maybe that's its own entity) with a set duration, metronome, time signatiure, and key. And then basically any track in that tree can be used to make different mixes without the burden/constraint of the forced lineage/having to all have the same root track.

I feel like this opens up some cool possibilities. Like I could create a new mix track using any combination of tracks from the track tree. and then maybe viewers could create a mix from tracks in the tree and then submit that and it would show up in the activity feed and the streamer could play it.

I think this should a hybrid approach. users should be able to just do the simple forced lineage approach, but they should also be able to do the new mix approach.

another thing i think could be cool is if there was some sort of voting system for tracks and mixes so viewers/users could vote on the next track/mix to play



It would be cool to show the social links/avatars of artists involved in the current track/mix in the UI.





## New UI

I'm thinking users need to be able to toggle between what's currently playing on stream (if stream is live for that track tree) and user's own selection.

### Now playing section
- shows all the layers (and waveforms) for the current track and their artist's names/social links/avatars
- this is either the stream track or the user's own selection

if the user leaves stream mode, they should be able to mute/solo/ change track gain

users need to be able to open the now playing mix in the DAW



### Explore section
users need to be able to navigate the tree and listen to tracks and mixes. they need to be able to add or swap out layers with whats in the now playing section (if they are in stream mode and they swap out a layer, it should exit stream mode since the user overwrote the current track/mix). users should be able to browse/play tracks without changing whats in the now playing section. that may be confusing, but i want the user's mix to persist until they choose to swap out a layer. You may propose a better way to handle this.



### Activity section
- users see a feed for who created tracks/collabs/mixes and when
- maybe this could also be where the voting system is




## Other 
- may eventually want to have a 24/7 interactive radio based on this concept


## Questions
- should the new mix track thing be a variant of the current track entity or a new entity?
- should this new mix track show up in the feed like other tracks?

- i think this new mix track thing should be an option for all tracks




## Decisions

