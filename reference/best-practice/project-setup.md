# Project Setup

Pack sources can be configured like in any other .NET project



&#x20;   A nuget.config next to a document or in one of its parent folders is used, for private feeds, credentials and package source mapping.

&#x20;   Central pack versions: a Directory.Packages.props next to a document or in one of its parent folders defines the package versions

&#x20;   New project.vl.json file in a folder or one of its parents: PackageRepositories lists package folders for the whole project, ManagePackageVersionsCentrally turns the Directory.Packages.props lookup off

&#x20;   The package manager lists VL packs of all configured feeds, including private and local ones



