# Commandline Arguments

## vvvv.exe
The following is a listing of commandline arguments that can be used when starting vvvv.exe:

Description|Argument
-|-
Allow to run multiple instances of vvvv in parallel|`--allowmultiple` or`-m`
Do not start the patch runtime on startup|`--stoppedonstartup` 
Open a VL document on startup|`--open` or `-o` + path to file
Override loading the default settings|`--settings` + path to file
Do not load editor extension packages|`--noextensions`
Log issues during startup to %UserProfile%\Documents\vvvv\gamma\vvvv.log |`--log`
Enable GPU debugging with VL.Stride. See [GPU Debugging](../libraries/3d/gpu-debugging.md).| `--renderdoc` and `--debug-gpu`
[Boygroup](boygrouping.md) server|--bind IP[:OptionalPort]
Boygroup client|--server IP[:OptionalPort]
Boygroup working directory|--working-directory "path\to\directory"

Example:

    vvvv.exe -o "c:\myproject\foo.vl"


## vvvv.exe and vvvvc.exe
The following commandline arguments apply to both vvvv.exe and [vvvvc.exe](exporting.md#the-commandline-compiler):

Description|Argument
-|-
Replace the folder packs get extracted to (default: the global NuGet packages folder). Exporting uses it as well.|`--nuget-path` + path to directory
List of package repositories: folders of single source packages, folders containing several source packages, or folders containing .nupkg files. See [Local packs during development](../best-practice/project-setup.md#local-packs-during-development).|`--package-repositories` + a semi-colon separated list of paths
Opt-out of the read-only default for libraries in order to work on them. For details, see [Editable Packages](../language/compilation.md#editable-packages).|`--editable-packages` + a semi-colon separated list of packages. Glob patterns are allowed, e.g. VL.IO.*

## vvvvc.exe
The following commandline arguments apply to [vvvvc.exe](exporting.md#the-commandline-compiler) only:

Description|Argument
-|-
The verbosity of the output. |`-v`, `--verbosity` + Trace \| Debug \| *Information* \| Warning \| Error \| Critical \| None
Ignore VL compile errors (red nodes). |`--ignore-errors` + true \| *false*
Ignore runtime errors (pink nodes). |`--ignore-unhandled-exceptions` + true \| *false*
Choose where the exported program and files will be created. Default = %UserProfile%\Documents\vvvv\gamma\Exports\AppName|`--output-directory` + path to directory
Choose an .ico file to be associated with the generated executable.|`--app-icon` path to the .ico file
Choose how assets will be referenced in the exported application. See [Asset behavior](exporting.md#asset-behavior). |`--asset-behavior` valid values: RelativeToDocument \| *RelativeToOutput*
Choose between Windows (GUI) or Console application. |`--output-type` + Exe \| *WinExe*
Choose the runtime identifier to build for. |`--rid` + *win-x64* \| win-x86 \| win-arm64 \| osx-x64 \| osx-arm64 \| linux-x64 \| linux-arm \| linux-arm64
Whether or not the build directory (OutputDirectory/src) should be cleaned before doing the export. |`--clean` *true* \| false

For example to build a console app for Linux x64 run:

    vvvvc.exe --rid linux-x64 --output-type Exe
