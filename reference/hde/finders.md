# Finders

The development environment offers 2 different ways to find stuff quickly

* Finder: Searches for strings in the active patch
* SymbolFinder: Searches for documents, patches, operations, pads

## Finder
Press <span class="keyseq"><kbd>Ctrl</kbd><kbd>F</kbd></span> in any patch to search for local occurrences of strings. Type a string and then use <span class="keyseq"><kbd>F3</kbd></span> or <span class="keyseq"><kbd>Enter</kbd></span> to navigate through the results. Press <span class="keyseq"><kbd>ESC</kbd></span> to hide the results again.

![Finder bar searching for local string occurrences in a patch](../../images/hde/vl-Finder-Finder.png)
<center>Finder</center>

## SymbolFinder
Press <span class="keyseq"><kbd>Ctrl</kbd><kbd>Shift</kbd><kbd>F</kbd></span> or <span class="keyseq"><kbd>Ctrl</kbd><kbd>,</kbd></span> to globally search for any symbol including the given string.

![Symbol Finder dialog for global symbol search across documents](../../images/hde/vl-Finder-SymbolFinder.png)
<center>Symbol Finder</center>

Use the shortcuts below followed by a " " (space) to narrow down your search:

Shortcut | Description
-|-
d|Search for documents only
p|Search for patches (types, processes) only
m|Search for member operations only
u|Search for utility operations only
f|Search for fields only
