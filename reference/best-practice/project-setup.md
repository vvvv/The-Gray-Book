# Project Setup

For projects at a certain size you'll want to know about the following possibilities. All of them are optional:

## Package sources
Package sources can be configured like in any other .NET project.

[nuget.org](https://nuget.org) is only the default source for packs. For in-house development you may want to add your own NuGet feed that serves private packs in addition to the public ones. Note that also a local folder that stores .nupkg files can act as a NuGet source! 

This is possible using a [nuget.config](https://learn.microsoft.com/en-us/nuget/reference/nuget-config-file) file, placed next to your main .vl document or in one of its parent folders. 

When opening a .vl document, vvvv will look for a `nuget.config` file in the same folder or one of its ancestors. 

For example, to access a private feed hosted on github, a config like this is can be used:

```xml
<configuration>
  <packageSources>
    <!-- A private online NuGet feed -->
    <add key="MyPrivateNuGetFeed" value="https://nuget.pkg.github.com/GITHUB_USERNAME/index.json" />

    <!-- A local NuGet feed can be specified with absolut or relative path -->
    <add key="MyLocalPackages" value="..\local-packages" />
   
    <!-- Standard NuGet feed -->
    <add key="nuget.org" value="https://nuget.org" />
  </packageSources>
  <packageSourceCredentials>
    <MyPrivateNuGetFeed>
      <add key="Username" value="<GITHUB_USERNAME>" />
      <add key="ClearTextPassword" value="<TOKEN>" />
    </MyPrivateNuGetFeed>
  </packageSourceCredentials>
</configuration>
```

For alternatives to using "ClearTextPassword", see the [docs for packageSourceCredentials](https://learn.microsoft.com/en-us/nuget/reference/nuget-config-file#packagesourcecredentials)!

## Local packs during development

When you work on packs, you can make vvvv use them via the `--package-repositories` [commandline argument](../hde/commandline-arguments.md). It takes a semicolon-separated list of paths, each being one of:

- the folder of a single source package, e.g. `C:\dev\VL.MyLib` containing `VL.MyLib.vl`
- a folder with several source packages in its subfolders, e.g. a clone of [VL.StandardLibs](https://github.com/vvvv/VL.StandardLibs)
- a folder containing `.nupkg` files

### Working on sources
A source package found this way is used instead of an installed pack of the same name, whatever version a document references. See [Contributing to existing libraries](../extending/contributing.md#source-package-repositories) for how to set this up and how to make such packages editable.

### Testing locally built .nupkg files
A folder with `.nupkg` files acts as an additional package source, next to nuget.org. vvvv restores your packs from it just like it would from an online feed, so you see exactly what a user installing them gets:

    vvvv.exe --package-repositories C:\dev\nupkgs

This has the same effect as adding the folder as a local feed in a [nuget.config](#package-sources), but needs no file next to your documents.

Like any other pack, they get extracted into the global NuGet packages folder (`%UserProfile%\.nuget\packages`), or into the folder given via `--nuget-path`. Exporting an application uses the same folder.

> [!WARNING]
> NuGet doesn't extract a pack again if that version is already in the packages folder. If you rebuild a pack without changing its version, delete its folder there (`<packages folder>\<pack id in lowercase>\<version>`) before restarting vvvv. Otherwise vvvv keeps using the previous build. Alternatively point `--nuget-path` to a separate folder you can simply delete.

### Exporting
When [exporting](../hde/exporting.md) an application, the package sources vvvv uses, including these folders, are written to the `NuGet.config` of the generated project. No extra argument is needed. Only these sources are used: sources from your user-wide NuGet configuration (`%AppData%\NuGet\NuGet.Config`) or from nuget.config files above the export folder don't count.

## Central pack versioning
If for a project you want to centrally control the versions of used packs, use a [Directory.Packages.props](https://learn.microsoft.com/en-us/nuget/consume-packages/central-package-management) file next to the main .vl document or in one of its parent folders.

Example:
```xml
<Project>
  <PropertyGroup>
    <ManagePackageVersionsCentrally>true</ManagePackageVersionsCentrally>
  </PropertyGroup>
  <ItemGroup>
    <PackageVersion Include="PackageA" Version="1.0.0" />
    <PackageVersion Include="PackageB" Version="2.0.0" />
  </ItemGroup>
</Project>
```


