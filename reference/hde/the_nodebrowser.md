---
title: "The Node Browser in vvvv gamma"
description: "Find, filter, and instantiate nodes, language primitives, categories, tags, and overloaded signatures using the vvvv gamma Node Browser."
---

# The Node Browser

When opening the NodeBrowser via a left double-click anywhere on a patch what you see is:

* Language primitives (Node, Input, IOBox,...)
* A list of top-level node categories (2D, 3D, Animation,...)
* A list of your favorite and currently referenced Packs

<img src="../../images/hde/vl-Nodebrowser-Nodebrowser.png" height="460" alt="Node Browser showing language primitives, node categories, and packs">

You can also bring up the NodeBrowser:

* While linking by double leftclicking to create a node that is connected to the link at hand
* By double leftclicking on an existing link to insert a node there
* By double leftclicking an existing node to replace it

## Filtering nodes

The circles on the left side are filters that let you quickly include or exclude a certain group of nodes. Hover them with the mouse to see their purpose and click to toggle them on or off:
- Include high level nodes (the standard set)
- Include potential future nodes (Experimental)
- Include low level nodes (Advanced)
- Include obsolete, old nodes (Obsolete)

<img src="../../images/hde/vl-Nodebrowser-Filter1.png" alt="Node Browser top filter circles for Advanced, Experimental, and Obsolete nodes">

The bottom two circles are two more filters:
- Include internal nodes (those that are only visible inside this document)
- Include external nodes (from referenced Packs and .dlls)

![Node Browser bottom filter circles for Internal and External nodes](../../images/hde/vl-Nodebrowser-Filter2.png)

If you see a dot inside of a circle, it means that, given the current search term you would get additional nodes listed, if this filter was on.

The defaults for those filters can be set via the [Settings](settings.md) in the "Advanced" section.

## Finding Nodes
There are different ways to navigate the list of available nodes:

* By category
* By tag

In both cases it helps to be familiar with the icons:

<img src="../../images/hde/vl-Nodebrowser-Icon-Category.png" height="20" alt="Category icon"> Category

<img src="../../images/hde/vl-Nodebrowser-Icon-Nuget.png" height="20" alt="Pack icon"> Pack

Nodes:

<img src="../../images/hde/vl-Nodebrowser-Icon-Process.png" height="20" alt="Process Node icon"> Process Node

<img src="../../images/hde/vl-Nodebrowser-Icon-Operation.png" height="20" alt="Operation Node icon"> Operation Node

Types:

<img src="../../images/hde/vl-Nodebrowser-Icon-Type_Record.png" height="20" alt="Record type icon"> Record

<img src="../../images/hde/vl-Nodebrowser-Icon-Type_Mutable.png" height="20" alt="Class type icon"> Class

<img src="../../images/hde/vl-Nodebrowser-Icon-Type_Enum.png" height="20" alt="Enumeration type icon"> Enumeration

<img src="../../images/hde/vl-Nodebrowser-Icon-Type_Interface.png" height="20" alt="Interface type icon"> Interface


Hovering any entry that represents a node will show you the nodes Inputs and Outputs in the topright corner of the NodeBrowser and a tooltip will show you the description associated with the node if available.

When you're clicking an entry that represents a node two things may happen:

* If your selection is unambiguous the node will be created
* There are situations where a selection is ambiguous in which case the NodeBrowser prompts you to specify more details by choosing from the offered options.

### Search By Category
Nodes in VL are organized in a hierarchical structure of categories. Click any of the categories to enter it.

<img src="../../images/hde/vl-Nodebrowser-Tags.png" height="460" alt="Node Browser category tag filter shown in the bottom right">

Note that when entering a category, a tag appears in the bottom right part of the NodeBrowser. The listing is now filtered by this tag. Choose another category from the listing to refine your search or remove a tag by clicking on the X button next to it. Pressing the ESC button always removes the last tag.

### Search By Tag
Enter any word to search for it.

## Language Primitives
The language primitives are written in _italic_:

* IOBox
* Pad
* Pins (Input, Output)
* Patch Definition
* Canvas
* Record Definition
* Class Definition
* Operation Definition
* Delegate
* Regions (Repeat, Foreach, If)

Many of the primitives can be given a name directly after choosing to create them via the NodeBrowser. For Pins and Pads it also works the other way round: type a name into the NodeBrowser and then click Pin/Pad to create the respective element with already the desired name set.

## Referencing Packs

As an alternative to using [Packman](packman.md) you can simply add a reference to a pack via the Nodebrowser. 

<img src="../../images/hde/vl-Nodebrowser-Nugets.png" height="460" alt="Referencing a pack directly from the Node Browser">

Type the name of any pack, select it and you're done. When a pack is referenced, all its nodes show up in the NodeBrowser. 

If you want to get rid of a pack again simply click the little "X" next to its entry in the NodeBrowser.

## Nodes that only differ by Signature
We typically distinguish nodes by Name, Version or Category.
But in some cases there are several nodes that share all of the above. 
When in the process of designing the surface of a library we typically give nodes a Version to distinguish nodes that only differ by a detail, but in other cases we import nodes from a dll without naming each of the overloads differently.

In these cases the user needs to select the node by choosing a signature:

![grafik](https://user-images.githubusercontent.com/575557/200344675-54f48159-7444-41e6-b6b4-3a864916608d.png)

We have two modes to let the user select the node:
* choose a node signature. This is like choosing several pins at once.
* choose single pins in a multiple choice fashion

### Choose a node signature
In our case we see three entries corresponding to the three available nodes:

![grafik](https://user-images.githubusercontent.com/575557/200342798-ecf5e1c0-ba9b-4e97-adbc-3bb549f74a8a.png)

### Choose single pins

This is how the workflow for choosing single pins works:
* If there is a node that is clearly simpler than all others in terms of its signature, this node will be placed.
* Double-clicking on the node will show you pins that you can opt into
* Selecting such a pin will again close the node browser if there is one node that is clearly simpler than any other with that pin configuration.
* Double-clicking the node will allow you to see if there are more pins that you could add, and which pins you already committed to. You can cancel pin choices individually in order to find the overload you need.
This workflow can be helpful in cases where many overloads with many pins show up. You don't need to keep track of all the different variations. Just tell the node browser which pins you want to work with and you'll be presented pins that are still an option.

Activate this workflow by choosing

![grafik](https://user-images.githubusercontent.com/575557/200347537-bee02efb-80e3-4ce2-a770-27175a3c5fc6.png)

