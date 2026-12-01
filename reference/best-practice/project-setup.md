# Project Setup

For projects at a certain size you'll want to know about the following possibilities. All of them are optional:

## Package sources
Package sources can be configured like in any other .NET project.

[nuget.org](https://nuget.org) is only the default source for packs. For in-house development you may want to add your own NuGet feed that serves private packs in addition to the public ones. 

This is possible using a [nuget.config](https://learn.microsoft.com/en-us/nuget/reference/nuget-config-file) file, placed next to your main .vl document or in one of its parent folders. 

When opening a .vl document, vvvv will look for a `nuget.config` file in the same folder or one of its ancestors. 

For example, to access a private feed hosted on github, a config like this is can be used:

```xml
<configuration>
  <packageSources>
    <add key="MyPrivateNuGetFeed" value="https://nuget.pkg.github.com/GITHUB_USERNAME/index.json" />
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

## Project file
A `project.vl.json` file next to the main .vl document or in one of its parent folders allows you to:
- Specify package repositories using the `PackageRepositories` tag. This is an alternative to using the `--package-repositories` [Commandline Argument](../hde//commandline-arguments.md).
- Opt out of central pack versioning using the `ManagePackageVersionsCentrally` tag (which is otherwise true by default if a `Directory.Packages.props` file is found)

Example:


