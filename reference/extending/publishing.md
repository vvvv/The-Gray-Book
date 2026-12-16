# Publishing a Pack

The following guide covers the necessary steps to setup a workflow on your Github repository that will publish your plugin to nuget.org or any feed you like using the [PublishVLNuget](https://github.com/vvvv/PublishVLNuget) Github Action.

The guide assumes you already have created an account for GitHub and nuget.org and that you have access to an existing VL GitHub repository.

## References

The explained configuration is currently being used for libraries such as:

* [VL.IO.OSC](https://github.com/vvvv/VL.IO.OSC)
* [VL.Devices.AzureKinect](https://github.com/vvvv/VL.Devices.AzureKinect)
* [VL.Devices.Nuitrack](https://github.com/vvvv/VL.Devices.NuiTrack)
* [VL.Devices.RealSense](https://github.com/vvvv/VL.Devices.RealSense)
* [VL.OpenCV](https://github.com/vvvv/VL.OpenCV)

Feel free to use them as starting points for your own library.

## A brief introduction to Github Actions

Github actions are small scripts with a specific purpose, allowing you to automate tasks on your repos. They are actually the building blocks of what's called a _workflow_ : you chain several actions one after the other in your own small script, and decide under which condition the workflow is triggered (a new commit on `main`, a new tag, etc).

Our action will do the following tasks for you :

- Build your Visual Studio solution, if your plugin has one
- Download a package icon from an external url if you don't want to commit it to your repos every time
- Pack your nuget either using a `nuspec` or a `csproj` file
- Publish it to nuget.org (or any other feed)

An action takes input parameters, listed as key-value pairs. In a workflow script, our action could look like this :

```yaml
- name: Publish VL Nuget
    uses: vvvv/PublishVLNuget@1.1.0
    with:
    csproj: src\VL.MyLib.csproj
    nuspec: deployment\VL.MyLib.nuspec
    icon-src: https://foo.bar/icon.png
    icon-dst: ./deployment/nugeticon.png
    nuget-user: ${{ secrets.NUGET_USER }}
```

For a list of all the input parameters the action can handle, head over to its [Github repo](https://github.com/vvvv/PublishVLNuget#inputs).

For more information on Github Actions, check the [official documentation](https://docs.github.com/en/free-pro-team@latest/actions).

## Preliminary notes

### nuspec file

The nuspec file contains your nuget's metadata, such as version, author and dependencies. It also specifies which files should be included in your final package. We recommand putting it in a `deployment` folder at the root of your repo, but it can be anywhere you like.

For more information on the `nuspec` file format, check the [documentation](https://docs.microsoft.com/en-us/nuget/reference/nuspec) from Microsoft.

#### Dependencies

In the nuspec file, make sure you list the nugets needed by your library/project under the `dependencies` section.

#### Assets, binaries, help files, etc.

In the nuspec file, make sure you list any assets, dlls, help patches, etc. under the `files` section.

#### Version

Your package version should follow the [semver](https://semver.org/) specification.

A nuget package can come in two versions, a release version or a pre-release version.

A pre-release package implies that the package is currently under development and things can change drastically from one version to the next. Functionality can also be expected to break or become unstable from time to time.

A release package implies that the package has been properly tested and polished for production. No major breaking changes are expected to happen and stability within the package should be reliable.

If you want to publish a pre-release version of your package you need to instruct nuget.org that this is indeed a pre-release version. To do this you must add the `-alpha` suffix at the end of your package's version.

### `csproj` file

If your plugin has a `csproj` file, it can also be used to pack your nuget in place of a `nuspec` file. For more information, please refer to [this section](https://docs.microsoft.com/en-us/nuget/create-packages/creating-a-package-msbuild) of the Nuget documentation.

If you plan to use it for that purpose, just omit the `nuspec` input of the Github Action.

### Package icon

Our Github Action allows you to specify a package icon from an external source with the `icon-src` and `icon-dst` input parameters. That way, you don't have to commit your icon file to your repo. The file will be downloaded and put inside your package each time your workflow runs.

Please note that you have to set the `icon-dst` input parameter to an already existing folder in your repo. We suggest you simply download it to the root of the repository, like so:

```yaml
(...)
- name: Publish VL Nuget
    uses: vvvv/PublishVLNuget@1.1.0
    with:
    (...)
    icon-src: https://wwww.url.to/nugeticon.png
    icon-dst: ./nugeticon.png
```

#### Using a `nuspec` file

In your action, set the icon destination to the root of the repo :

```yaml
(...)
- name: Publish VL Nuget
    uses: vvvv/PublishVLNuget@1.1.0
    with:
    (...)
    icon-src: https://wwww.url.to/nugeticon.png
    icon-dst: ./nugeticon.png
```

> Note : paths in the workflow file are relative to the root of the repo.

Then, in the `file` section, your nuspec file must reference it from where the action will download it (`src` attribute) and place it wherever you like (`target` attribute), making sure `target` matches where the `metadata` section expects it.

```xml
(...)
    <metadata>
        (...)
        <icon>icon\nugeticon.png</icon>
    </metadata>
    <files>
        (...)
        <file src="..\nugeticon.png" target="icon\">
    </files>
(...)
```

> Note : paths in the nuspec file are relative to where the file itself is placed.

#### Using a `csproj` file

You can setup an icon for your project inside Visual Studio. Beware you'll have to specify a path to a file that does not exist yet, since the Action will take care of downloading it later on. This can feel weird since Visual Studio's UI gives your a `Browse` button for you to pick a file. simply fill the path manually to match the `icon-src` property of your workflow file.

For instance, your worflow file would look like this:

```yaml
(...)
- name: Publish VL Nuget
    uses: vvvv/PublishVLNuget@1.1.0
    with:
    csproj: src\Whatever\Whatever.csproj
    icon-src: https://wwww.url.to/nugeticon.png
    icon-dst: ./deployment/nugeticon.png
    nuget-user: ${{ secrets.NUGET_USER }}
```

And your Visual Studio configuration like this : 

![Visual Studio](/images/libraries/publishing_icon_in_visualstudio.png)

## Using the Action

Before it can publish your plugin, the workflow has to prove to nuget.org that it is allowed to do so. There are two ways to do that :

- [Trusted Publishing](#setting-up-trusted-publishing) : you tell nuget.org which repository and which workflow may publish your packages. No secret key is stored anywhere.
- An [API key](#getting-a-nugetorg-api-key) : you create a long-lived key and store it in your repository's secrets. Use this if you publish to a NuGet feed other than nuget.org, like GitHub Packages or a private feed (see the `nuget-feed` [input](https://github.com/vvvv/PublishVLNuget#inputs) of the action).

You only need one of the two.

### Setting up Trusted Publishing

nuget.org describes [Trusted Publishing](https://learn.microsoft.com/en-us/nuget/nuget-org/trusted-publishing) as a better way to publish packages, since you don't need to manage long-lived API keys anymore. Instead, each time your workflow runs, our action asks nuget.org for a temporary key that is only valid for one hour. There is nothing to copy, nothing that can leak and nothing to renew.

The following steps will guide you through the nuget.org configuration, before proceeding please make sure you have a working account and are logged-in in nuget.org.

1. Click on your user name at the top right
2. Click on `Trusted Publishing` in the menu that pops up
3. Click on `+ Create`
4. Under `Policy Name` type any name that helps you identify the policy, like the name of your repository
5. Under `Package Owner` make sure you select the appropriate option depending on your case, if the package should belong to an organization you are part of rather than to you, choose said organization now
6. Under `CI/CD Provider` select `GitHub Actions`
7. Under `Repository Owner` type the GitHub user or organization your repository belongs to
8. Under `Repository` type the name of your repository
9. Under `Workflow File` type the name of your workflow file, which is `main.yml` if you follow this guide. Type the file name only, without the `.github/workflows/` path
10. Leave `Environment` empty, unless your workflow uses a GitHub Actions environment
11. Under `Select Scopes` make sure `Push` and `Push new packages and package versions` are selected
12. Under `Glob Patterns and Packages` type `*` to allow all packages of the package owner, or the ID of your package to allow only this one
13. Click `Create`

Now add your nuget.org user name to your repository's secrets. To do so, please refer to [this page](https://docs.github.com/en/actions/reference/encrypted-secrets#creating-encrypted-secrets-for-a-repository) of the Github documentation. Remember your secret's name, we will use it in the next step when we'll create our workflow file. We suggest you simply call it `NUGET_USER`.

NOTE: The user name is the name of your nuget.org profile, ***not your email address***. It has to be the name of the user who created the policy, even if the package belongs to an organization.

> Note : a new policy can be only temporarily active for 7 days, which usually happens with private repositories. Run your workflow once within that time and the policy becomes permanently active. If you missed it, you can restart the 7 days on the `Trusted Publishing` page.

> Note : our action supports Trusted Publishing for nuget.org only. For any other NuGet feed, use an API key as described below.

### Getting a nuget.org API key

If you publish to a NuGet feed other than nuget.org, or if you can't use Trusted Publishing, you can use an API key instead. In that case you can skip the previous section.

The following steps will guide you through the nuget.org configuration, before proceeding please make sure you have a working account and are logged-in in nuget.org.

1. Click on your user name at the top right
2. Click on `API Keys` in the menu that pops up
3. Click on `+ Create`
4. Under `Key Name` type the name of your repository or project, this is going to be the official package name for the world when they type `nuget install <YourPackageName>`
5. Under `Package owner` make sure you select the appropriate option depending on your case, if the package should belong to an organization you are part of rather than to you, choose said organization now
6. Under `Glob Pattern` type: *
7. Click `Create`

NOTE: At this point you should see your newly created package listed with a yellow warning message reminding you to copy your key, ***this is a crucial step as this is the only time you will be able to copy this value***. 

Click on `Copy` below your package's description and add it to your repository's secrets. To do so, please refer to [this page](https://docs.github.com/en/actions/reference/encrypted-secrets#creating-encrypted-secrets-for-a-repository) of the Github documentation. Remember your secret's name, we will use it in the next step when we'll create our workflow file. We suggest you simply call it `NUGET_KEY`.

### Creating the workflow file

Create a new `main.yml` file in your repository in a `.github/workflows` directory. Your repo structure should look like this :

```text
├── .github
│   └── workflows
│       └── main.yml
├── deployment
│   ├── VL.MyLib.nuspec
├── help
│   └── Basics
│       ├── HowTo Foo.vl
│       └── HowTo Bar.vl
├── src
│   └── MyLib
│       ├── Baz.cs
│       ├── MyLib.csproj
│       └── MyLib.sln
├── README.md
└── VL.Whatever.vl
```

Before using `PublishVLNuget`, you need to add a few pre-existing other actions that are needed by it. So in your `main.yml` file, paste the following :

```yaml
name: push_nuget

# on push on main
on:
  push:
    branches:
      - main
    paths-ignore:
      - README.md

jobs:
  build:
    runs-on: windows-latest
    permissions:
      id-token: write
      contents: read
    steps:
    - name: Git Checkout
      uses: actions/checkout@master
    
    - name: Setup MSBuild.exe
      uses: microsoft/setup-msbuild@v3

    - name: Setup Nuget.exe
      uses: nuget/setup-nuget@v4.0
```

The `on` section describes under which condition the workflow is triggered. Here, we specify that when there's a new commit on `main` *except* if it's on `README.md`, we trigger the workflow.

The `permissions` section is only needed for Trusted Publishing. `id-token: write` allows the workflow to identify itself to nuget.org. Since setting permissions removes the default ones, we also have to add `contents: read` for the git checkout to keep working. If you use an API key, you can omit the whole section.

Then, in our job, we add three actions :

- `actions/checkout` make sure to use the latest version of the git checkout action
- `microsoft/setup-msbuild` makes sure our action can use `msbuild.exe` to build your solution
  - As a consequence, if your plugin does not have a Visual Studio solution, you can omit this
- `nuget/setup-nuget` installs `nuget.exe`. We need it in our action to pack and push your plugin to nuget.org.

Now that everything is setup, we can add our action and fill its parameters accordingly.

```yaml
- name: Publish VL Nuget
    uses: vvvv/PublishVLNuget@1.1.0
    with:
    csproj: src\VL.MyLib.csproj
    nuspec: deployment\VL.MyLib.nuspec
    icon-src: https://foo.bar/nugeticon.png
    icon-dst: ./nugeticon.png
    nuget-user: ${{ secrets.NUGET_USER }}
```

> NOTE : paths in the workflow file are relative to the root of your repo!

Wonder what is that `{{ secrets.NUGET_USER }}`? Check [Setting up Trusted Publishing](#setting-up-trusted-publishing).

If you use an API key instead, replace the last line with `nuget-key: ${{ secrets.NUGET_KEY }}`. Check [Getting a Nuget API Key](#getting-a-nugetorg-api-key).

### Push!

You can now push to your `main` branch and trigger a new deployment of your plugin. Make sure that you bump your plugin's version in your `nuspec` or `csproj` file, otherwise nuget.org (or any feed you're using) will refuse your plugin.

Head over to the _Action_ section of your repo to monitor your worflow run in real time. If errors occur during the workflow run, they'll show up here.

![Workflow Run](/images/libraries/publishing_workflow_run_report.png)

### Categorize the pack
In order for packs that are on nuget.org to show up in the [package browser](https://vvvv.org/packs) make sure:
- The pack has a tag "VL" -> This will make it show up but only in the "Unsorted" category
- The pack is added to the [list of curated libraries](https://github.com/vvvv/PublicContent/blob/master/Libraries.xml), which defines the categories used in the browser. Note: A pack can appear in multiple categories!
