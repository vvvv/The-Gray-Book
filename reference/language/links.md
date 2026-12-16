# Links

Links are the connections between pins on which data flows from one node to another. There are 3 different kinds of links:

![Three VL link types: normal solid link, reference dotted link, and delegate dashed link](../../images/reference/language/linktypes.png)

*Image:Normal Link (solid), Reference Link (dotted), Delegate Link (dashed)*

In [datatype patches](patches.md#datatype-patches), links can have colors, which tells you which [member operation](operations.md#member-operations) they belong to. 

![Yellow sock execution order warning on a mutable link connected to multiple nodes](../../images/reference/language/yellowsock.png)

A "yellow sock" on a link is a warning that the source of the link is mutable and it connected to more than one downstream node. Please read the full explanation in the tooltip to learn what this means and how you can deal with it. 

For many different actions you can do while creating a link, or on existing links, see [Link Shortcuts](../hde/keyboard-shortcuts.md#links).

## Rearranging Links

Grabbing links near a hub (Pin, Pad, ...) lets you re-connect them to another hub by dropping them there. 

![Video showing how to grab and reconnect links near pins and pads](../../images/reference/language/links.mp4)

- On output hubs multiple links can be grabbed at the same time. 
- If links are selected, only those move. 
- Dropping a link onto an input that already has a connection, swaps the two links. 
- If you have your drag configured to start a new link (via [Settings](../hde/settings.md)), hold `Ctrl` to execute the gesture described here. 