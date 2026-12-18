---
title: "Packman Package Manager"
description: "Install, update, and manage VL packs, NuGet packages, .vl files, .csproj projects, and .NET assemblies in vvvv gamma with Packman."
---

# Packman

The package manager covers two aspects:
- **Managing references** to packs, files (.vl, .dll, .csproj) and .NET Framework Assemblies
- **Browsing Packs** for VL and NuGet **Packs**, which are bundles of .vl and .dll files. Those can be installed and referenced with a single click, giving you access to all nodes the pack exposes.

## Managing References

In this section you get an overview of all referenced packs, files and .NET Framework assemblies. 

### Packs

![Packman Packs section listing referenced packages and Add button](../../images/reference/hde/addpacks.png)

Click the `Add...` button in the Packs section to switch to the [package browser](#browsing-packs) from where you can add packs.

### Files

![Packman Files section for adding .vl, .dll, or .csproj references](../../images/reference/hde/addfiles.png)

Click the `Add...` button in the Files section to add a reference to either:
- Existing Files: (.vl documents, .csproj files, .dll files)
- New VL Document
- New C# File
- .NET Framework Assembly

For advanced usage: Using the `...` menu next to every file reference, you can also set two flags:
- Forward: If activated, the files nodes will also be seen by any other document that references the current document
- Allow access: If activated, the files nodes will be visible even though they have not been forwarded

#### .NET Framework Assemblies
If you need to reference an assembly of a .NET Framework, then always prefer that over referencing the same as a .NET NuGet reference.

#### Node Factories
If any of the pack or file references has a Node Factory, it will also show up in a "Node Factories" section. For every factory you can then choose:
- Add/Remove: To see, or not see the nodes of the factory in this document
- Forward: To see, or not see the nodes of the factory in a document referencing this document

## Browsing packs

![Packman package browser showing available VL and NuGet packs](../../images/reference/hde/packman.png)

For basic usage there is not much you need to know:
- Open Packman using Ctrl + F3
- Choose the "Browse Packs" tab
- Find the pack you want to use
- Click the blue "Add" button to download and reference it to your active document
- Done
  
If you now save your vl document and open it on another PC, vvvv will automatically download all referenced packs.

Where does vvvv download packs to? The beauty: You don't have to care (somewhere in a system NuGet cache). 

That's mostly what you need to know for a start. 

## Updates 

Next thing you may encounter is that a new version was released for a pack that you reference. Packman will hint this to you like:

![Packman indicator showing a newer version is available for a referenced pack](../../images/reference/hde/packman-update-avail.png)

In case you want to update, simply choose the new version via the dropdown:

![Packman version dropdown selecting a new pack version to install](../../images/reference/hde/packman-updating.png)

vvvv will now download and reference this new version but also ask you to restart: 

![Packman prompt to restart vvvv after updating a referenced pack](../../images/reference/hde/packman-restart.png)

The reason for the required restart is that vvvv cannot replace the version of a pack at runtime. So only a restart makes sure that the newly selected version of the pack is loaded! You can savely click the "Restart vvvv" button there, and vvvv will re-open in the exact same state you were in but with the new reference loaded.  

## Version mismatches

A version mismatch warning generally shows up for referenced packs if the version you've chosen does not match the version of the pack that is currently loaded.

![Packman version mismatch warning on a referenced pack](../../images/reference/hde/packman-version-miss.png)

This can happen under different circumstances:
- If you see this warning after you've just changed the version of a pack, a restart is required to make sure the newly selected version of the pack is loaded (see above)
- In case multiple of your documents explicitly reference a different version of a pack you'll have to sort things and decide on one version for your whole project (see "Reference no specific version" below)
- If the warning shows up on a pack that has the "Built-In" tag, you need to understand the role of those packs, read on:
  
## Locked packs

vvvv ships with a range of packs that it needs itself to run. You can see those listed in the About dialog <span class="keyseq"><kbd>Shift</kbd><kbd>F1</kbd></span> where they are listed, ordered by open source license.

The exact version of those packs is defined per version of vvvv and cannot be changed! 

If you have a version mismatch with one of those, you loose. In such cases, the only thing that helps is choosing "No specific version", read on:

## Reference no specific version

In order to reduce "Version mismatch" warnings with built-in packs and help managing versions of packs across multiple documents there is a special feature: When referencing a pack, you can choose to "not use a specific version". This means that you're delegating the decision as to which exact version of a pack is loaded.  

![Packman option to not pin a specific pack version](../../images/reference/hde/packman-noversion.png)

Generally this option is the default for packs that have the "Built-In" tag, as for those, the decision regarding the exact version has already been made for you.

## Central Version Management
See [Project Setup](../best-practice/project-setup.md).

## Preferred version of a pack

The question may arise: When you simply choose to add a reference of a pack via the Nodebrowser, without specifying a version, what version will you get? The answer: vvvv has an idea of a preferred version per pack and here is how that's computed:

- Start assuming the latest stable version of the pack
- Check the [package-constraints](https://github.com/vvvv/PublicContent/blob/master/package-constraints.txt) file for known limitations of the pack regarding the running version of vvvv
- Settle on the latest available stable version of a pack that is not constrained by the package-constraints

Note how this information is also visualized in the version dropdown of each pack. If vvvv is aware of any incompatibilities between a specific version of a pack and the running instance of vvvv you'll see those "Stop" sign icons, meaning those versions of the pack will not work with the current vvvversion.

![Packman version dropdown with stop sign icons indicating incompatible versions](../../images/reference/hde/packman-preferred.png)

Keep in mind that the package-constraints file is edited by humans like you. So the information it provides is only as accurate as it is communaly maintained. 

## Custom NuGet sources
See [Project Setup](../best-practice/project-setup.md).

## Vulnerable packs

nuget.org (the default package repository vvvv gets packs from) maintains a list of packs with [known vulnerabilities](https://learn.microsoft.com/en-us/nuget/api/vulnerability-info) present in individual packs.

When installing a pack, vvvv checks against that list and informs you in case you've chosen a vulnerable version. Keep an eye on the [Log](https://thegraybook.vvvv.org/reference/hde/debugging-log.html) when adding a pack and look out for warnings like the following, to be aware of issues:

![Log window warning for a known vulnerable NuGet package version](../../images/reference/hde/packman-vulnerables.png)

## Favorites

Despite the sheer number of packs available, you may realize that often you only use the same. To give you quick access to those, we've added the idea of favorite packs. You can star packs in the Packman or Helpbrowser:

![Starring a pack as a favorite in Packman](../../images/reference/hde/packman-fav.png)

And then get quick access to those in a separate listing in Packman and also in the Node Browser:

![Packman Favorites listing for quick access to starred packs](../../images/reference/hde/packman-fav2.png)

Little caveat: If you've used favorites in the Helpbrowser before 8.0, those will not be transferred to the new system automatically.

## Support developers

Please pay extra attention to this special listing: 

![Packman listing highlighting packs with creator support links](../../images/reference/hde/packman-support.png)

Packs don't appear out of thin air. They are made and maintained by your fellow patchers. If a pack is useful to you, please support the creator! 
