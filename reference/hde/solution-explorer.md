# Solution Explorer

The Solution Explorer offers 3 views that help you navigate your code base and its dependencies:
- **All Documents**: Includes implicitly opened documents
- **Open Documents**: Only explicitly opened documents
- **.NET Dependencies**: Listing of .NET DLLs referenced by the active document

## Documents

This view can be opened using the shortcut <span class="keyseq"><kbd>Ctrl</kbd><kbd>J</kbd></span>. It shows a tree view of the documents categories and definitions and their usages.

The example below shows that the active document has one Record called `Particle` which has 3 operations `Create`, `GetCircle` and `Update`. At the bottom we also see that the documents `Application` uses the `Particle`. 

![Solution Explorer Open Documents view showing Particle record and operations](../../images/reference/hde/solution-explorer-open-docs.png)

By double-clicking the entries in the tree view, the editor navigates to the selected item.

## .NET Dependencies

This view can be opened using the shortcut <span class="keyseq"><kbd>Ctrl</kbd><kbd>U</kbd></span>. It shows all .NET DLLs referenced by the active document and allows you to browse them.

The example below shows a document that has 3 DLLs referenced. By unfolding the tree view you can explore a DLLs name space, their types, properties and operations. 

![Solution Explorer .NET Dependencies tree displaying referenced DLL namespaces](../../images/reference/hde/solution-explorer-net-dependencies.png)

### Forwarding

This view is also especially useful when creating type fowards, see [Forwarding](../extending/forwarding.md).

