---
title: "Writing Custom Nodes Using C#"
description: "Step-by-step guide to writing custom VL nodes and stateful process nodes in plain C# for vvvv gamma."
---

# Writing nodes using C#

First you'll have to [choose a Code Editor](code-editors.md).

Writing your own nodes for VL using C# requires no VL specific knowledge or preparation. Essentially youâ€™re writing plain C# code that VL then turns into nodes. Here is a step by step guide to get you started, also available as a [vvvvTv episode](https://www.youtube.com/live/LZ-y5FOrdh0?si=76lNgMwPNrN1MgaO).

## Start from a Template

![Built-in C# Wizard dialog for creating custom node templates](../../images/reference/extending/csharp-wizard.png)

Use the built-in C# Wizard (as of version 5.0)
- `Quad` -> `New` -> `C# File`
- Choose one of the templates
  - By default  a .csproj file with the name of your current main document will be created. If such a .csproj already exists, it will add the C# file to it. This is assuming the typical scenario will be one .csproj file with possibly many .cs files for your project
  - Optional: To override this default behavior, you can open the `Customize` dropdown:
      - Manually specify a name for the .cs file
    - Choose to which among possibly multiple .csproj files you want the file added to
    - Uncheck `Use Existing` to create a new .csproj file
- In the `Open on Create` pulldown you can choose:
  - Open the .csproj: Ideally you have an IDE like Visual Studio 2022 installed and open the .csproj file
  - Open the .cs file: If you don't have a full IDE installed, you can also simply edit the .cs files with any text editor
  - Open Folder: In case you don't want to edit the file at this point, you can also just see where it is located by having the explorer opened, pointing to it
- Press `Create`
  - This will create the file(s) on disk and reference the .csproj file to you current main document

![Static Utils C# project template opened in Visual Studio 2022](../../images/reference/extending/StaticUtils.png)
<center>The Static Utils template opened in Visual Studio 2022</center>

The first time a new .csproj file is created, you will see it is automatically referenced to your active document, like so:

![Referenced .csproj file listed in a VL document](../../images/reference/extending/csharp-reference.png)
<center>A .csproj file referenced in a .vl document</center>

> NOTE
> Don't use referenced .csproj files when you're working on a library you're going to ship as a Pack! It would force the whole package and all packages that depend on it editable, meaning you'd lose the benefit of a [read-only package](../language/compilation.md#read-only-packages). 

## Create the node
Open the [NodeBrowser](../../hde/the_nodebrowser.md) and find the methods and classes of your c# file by their names.

The Utils templates' code for example will then translate to the following node in VL:

![DemoNode generated in VL from the Static Utils C# template](../../images/reference/extending/DemoNode.png)
<center>Resulting node in VL</center>

## Compilation and Hotswap
Everytime you make a change in a .cs file and save it, code compilation will be triggered and the running code immediately "hotswapped". 

### Static methods
This works flawlessly as long as you're only working with static menthods since those can be replaced on-the-fly without any side-effects. 

If there is an error in your C# code, all nodes stemming from the same project will turn red, with the tooltip indicating an error with the project, pointing you to the exact .cs file and line of the first error found.

![Red node error border and tooltip showing C# compile error file and line](../../images/reference/extending/csharp-error.png)

### Classes
If you're dealing with stateful code, it gets a bit more tricky. Here are two typical scenarios:

#### Process node
Assuming you want to treat your C# class like a [process node](../language/nodes.md#process-nodes) in VL, ie one instance per node, not dynamically spawning/killing instances, then attach the [`ProcessNode`](https://github.com/vvvv/VL.StandardLibs/blob/main/VL.Core/src/Import/ProcessNodeAttribute.cs) attribute to it. For an example of this, [see below](#process-nodes).

This allows vvvv to properly create/dispose instances of your class as needed, whenever you make a change to your C# code.

#### Dynamic instances
If your C# class is going to be used more like a "Particle", ie you'll be dynamically spawning/killing instances, a Forward as mentioned above will not help you with dispose issues that you may run into. So here is what you have to know: 

Every time you save your .cs file, you will loose all running state of instances that are defined in C# code!

As long as your C# code is fully managed, this will not be too big an issue. You'll see pink nodes with Nullpointer exceptions ("Object reference not set an instance of an object") in your patches where those instances were and restarting the patch with F9 will get you back into a running state.

It gets more tricky as soon as your C# code depends on unmanaged code (e.g. WinForms, device libraries,...) which requires manual disposal of resources. vvvv does not know about those resources and can therefore not clean those up properly! In such cases you'll end up with unfreed resources whenever saving your .cs file which often leads to undefined behavior (eg. devices that cannot be accessed anymore). Only a complete restart of vvvv will help to get into a working state in such situations!

## Debugging
When editing your code with Visual Studio, you can set break-points in your C# code. If your breakpoint shows a warning a la "..will not currently be hit" you need to change a setting in Visual Studio: In the "Debug" menu choose "Options..." and there find and disable "Require source files to exactly match the original version". 

Then [attach](https://learn.microsoft.com/en-us/visualstudio/debugger/attach-to-running-processes-with-the-visual-studio-debugger?view=vs-2022) to vvvv.exe and see the break-points hit. 

## Examples
Here are some simple examples and a few more details that will help you create your own nodes. Those are also available via:
 https://github.com/vvvv/VL.DemoLib

For more general considerations also see: [Design Guidelines](design-guidelines.md)

### Namespaces 
The Namespace you specify in C# will be used as the category in VL. Nested namespaces (using dot syntax) will be translated to nested categories accordingly.
The [`ImportAsIs`](https://github.com/vvvv/VL.StandardLibs/blob/main/VL.Core/src/Import/ImportAsIsAttribute.cs) attribute allows to import only a certain namespace, thereby stripping it from the resulting VL category.

### Pin Names

For better readability in VL, an operation's arguments are separated at camelCasing. So "firstInput" in C# turns into "First Input" in VL. The default â€œreturnâ€ value is called "Output" in VL.

```csharp
public static float PinNames(float firstInput, float secondInput)
{
    return firstInput + secondInput;
}
```

![Tooltip displaying custom C# parameter pin name in VL](../../images/libraries/vl-libraries-writingNodes-PinNames.png)
<center>Tooltip shows pin name</center>

### Default Values

Simply use the C# notation for defaults to define defaults for inputs in VL.

```csharp
public static float Defaults(float firstInput = 44f, float secondInput = 0.44f)
{
    return firstInput + secondInput;
}
```

![Input pin showing default value defined in C#](../../images/libraries/vl-libraries-writingNodes-Defaults.png)
<center>Default on Input</center>

### Multiple Outputs

Instead of returning a single value you can also use one or even multiple out parameters that will show up as output pins on the VL node:

```csharp
public static void MultipleOutputs(float firstInput, float secondInput, out float added, out float multiplied)
{
    added = firstInput + secondInput;
    multiplied = firstInput * secondInput;
}
```

![C# node with multiple output pins via out parameters](../../images/libraries/vl-libraries-writingNodes-MultipleOutputs.png)
<center>A node with multiple outputs</center>

### Function Overloading

You can write multiple operations with the same name that only differ in the number of input parameters:

```csharp
public static float MyAddition(float input, float input2)
{
    return input + input2;
}

public static float MyAddition(float input, float input2, float input3)
{
    return input + input2 + input3;
}
```

Choosing the respective node in the NodeBrowser will then ask you for a further choice to specify the which version you want to use.

*Image:NodeBrowser shows two nodes*

### Using Enums

You can use custom C# enums as input or output types to operations:
```csharp
public enum DemoEnum { Foo, Bar };

public static string StaticEnumDemo(DemoEnum e)
{
    return e.ToString();
}
```

![Enum IOBox connected to a C# node with a static enum parameter](../../images/libraries/vl-libraries-writingNodes-StaticEnum.png)
<center>Enum IOBox in VL patch</center>

For an example of a dynamic enum (ie, one whose entries change during runtime), see below.

### Using Generics

VL embraces generics, so of course you can write generic nodes easily:

```csharp
public static string Generic<T>(T input)
{
    return input.ToString();
}
```

![C# node exposing a generic output pin in VL](../../images/libraries/vl-libraries-writingNodes-Generic.png)
<center>Generic pin out of node</center>

### Operating on Spreads

The C# IEnumerable<> appears as Sequence<> in VL:

```csharp
public static IEnumerable<float> ReverseSequence(IEnumerable<float> input)
{
    return input.Reverse();
}
```

![C# node with a Spread input pin in VL](../../images/libraries/vl-libraries-writingNodes-Spreads.png)
<center>Spread node</center>

### Documentation

Use XML documentation in C# to provide some information about your nodes:

* Summary: A one-liner info about the node
* Remarks: Some additional remarks, like usage instructions, warnings,.. can be multi-line
* Param name: Short info for each Input
* Returns: Short info about the result of the node

```csharp
///<summary>Multiplies input by two</summary>
///<remarks>Some additional remarks</remarks>
///<param name="a">The A Parameter</param>
///<returns>Returns 2 times a</returns>
public static int HTMLDocuTest(int a)
{
    return a*2;
}
```

![XML documentation comments displayed in Node Browser and node tooltip](../../images/libraries/vl-libraries-writingNodes-Documentation.png)
<center>Documentation shows up in NodeBrowser and Tooltip</center>

> [!NOTE]
> The xml documentation will only be generated if the project has the `GenerateDocumentationFile` property set to `true`. C# projects created by vvvv will have this by default, if you're referencing an existing project you might have to add this on your own!

### C# Ref Paramters

You can use C# _ref_ parameters, but beware: Assigning the parameter leads to undefined behavior in VL (for now), so never write to but only read from _ref_ parameters!

```csharp
public static int RefParams(ref int firstInput)
{
    return firstInput + 4444;
}
```

![VL node generated from a C# method with a ref parameter](../../images/libraries/vl-libraries-writingNodes-RefParam.png)
<center>A node with a _ref_ parameter as an Input</center>

### Datatypes

Any datatype that you define as class or struct in C# can be used in VL:

* Any constructor will be available as a `Create` node
* Any public member will be available as a node in VL
  * A property will lead up to two nodes, one for the getter and one for the setter.
  * An event will be translated to a node of the same name returning an `IObservable<EventPattern<>>`. See below for details.

```csharp
public class MyDataType
{
    private float FX;

    public MyDataType(float x)
    {
        FX = x;
    }

    public float AddValue(float value)
    {
        var lastFX = FX;
        FX += value;

        return FX;
    }
}
```

![VL nodes generated from C# class constructors and member methods](../../images/libraries/vl-libraries-writingNodes-Datatypes.png)
<center>Corresponding nodes</center>

### Process nodes

Any class can be turned into a process node by attaching the [`ProcessNode`](https://github.com/vvvv/VL.StandardLibs/blob/main/VL.Core/src/Import/ProcessNodeAttribute.cs) attribute to it.
By default all its public members will be used as its fragments. The attribute provides various ways to tweak this behavior.

> [!NOTE]
> The attribute only works if the assembly has the `[assembly:ImportAsIs]` attribute set. C# projects created by vvvv will have this attribute set, if you're referencing an existing project you'll have to add it on your own, see [Setting assembly attributes](https://learn.microsoft.com/en-us/dotnet/standard/assembly/set-attributes).

```csharp
[ProcessNode]
public class Counter
{
    private int _value;

    public int Update(int increment)
    {
        return _value += increment;
    }
}
```

### Events/Observables

VL translates .net events that conform to the [.NET Core Event Pattern](https://docs.microsoft.com/en-us/dotnet/csharp/modern-events) to Observables automatically. So you can simply use events in your code and then access them in VL via the Observable pattern.

Here is an example of C# events without and with event arguments:

```csharp
public class MyDataType
{
    public event EventHandler OnValueChanged;
    public event EventHandler<MyGenericEventArgs<float>> OnValueExceeded;
    ...
}

public class MyGenericEventArgs<T> : EventArgs
{
    public readonly T Value;

    public MyGenericEventArgs(T value)
    {
        Value = value;
    }
}
```

In your code those could be called like this:

```csharp
public float AddValue(float value)
{
    if (value != 0)
    {
        FX += value;
        OnValueChanged?.Invoke(this, EventArgs.Empty);
    }

    if (FX > FThreshold)
        OnValueExceeded?.Invoke(this, new MyGenericEventArgs<float>(FX));

    return FX;
}
```
In VL those events are available as nodes of the same name that return an `Observable<EventPattern<>>`:

![C# class member operations and observable event nodes in VL](../../images/libraries/vl-libraries-writingNodes-Observables.png)
<center>How this looks in VL: a) Member Operations, b) ValueChanged event without any arguments, c) ValueExceeded event with an argument</center>

* In case your event does not have any arguments _(section 'b' on the image above)_, but simply sends a bang when something happens, use the `On Data` output of the HoldLatest [Reactive] node to be informed of the event.

* If your event does have arguments _(section 'c' on the image above)_ you'll receive an `Observable<EventPattern<MyGenericEventArgs<>>>` which you'll have to unpack using the EventArgs [Reactive.EventPattern] node, which is available via the VL.DevLib package. The node then gives you access to the Sender and Value of the EventArgs.

![Unpacking EventPattern arguments with the EventArgs node](../../images/libraries/vl-libraries-writingNodes-Observables-EventArgs.png)
<center>Unpacking using EventArgs</center>

For general information on workig with Observables see the chapter about [Reactive Programming](reactive.md).

### Dynamic Enums

Dynamic enums are useful in cases where you want to offer users a list of items to choose from, where the entries of that list may change during runtime. A typical example are nodes that give access to hardware devices that can be plugged in and removed anytime. 

For writing a dynamic enum, best start from one of the "Dynamic Enum" [C# file templates](#start-from-a-template).

If you want to better understand the templates code, read on:

Consider a normal enum in C#:
```csharp
enum MyEnum = { Foo, Bar }
```
Here `MyEnum` is what we call the type and `{ Foo, Bar }` makes its definition.

And the way we want to use such an enum in our code is to have it as the type of an input parameter to one of our operations,  like this:
```csharp
public static string EnumDemo(MyEnum e)
{
    return e.ToString();
}
```

#### Implementing dynamic Enums for VL

Now in order to create a dynamic enum for VL we also need those two elements, the type and the definition. Both need to be implemented as classes in C#:

* The type needs to implement `IDynamicEnum`
* The definition needs to implement `IDynamicEnumDefinition`

both of which come with the VL.Core NuGet.

To make their use easier there are also baseclass implementations available:

* `VL.Lib.Collections.DynamicEnumBase<T, U>`
* `VL.Lib.Collections.DynamicEnumDefinitionBase<U>`
* `VL.Lib.Collections.ManualDynamicEnumDefinitionBase<U>`

Note that the definition base classes are Singleton, meaning that its implementation takes care that always only one instance exists of it globally. We want this because it is important that any node that is referring to a specific enum definition always gets exactly the same entries!

Using the above two baseclasses, an implementation of your own dynamic enum could look like this:

##### 1. Create an enum type

First derive from the `DynamicEnumBase` to create your own enum type.

```csharp
[Serializable]
public class MyEnum: DynamicEnumBase<MyEnum, MyEnumDefinition>
{
    public MyEnum(string value) : base(value)
    {
    }

    [CreateDefault]
    public static MyEnum CreateDefault()
    {
        //use method of base class if nothing special required
        return CreateDefaultBase();
    }
}
```

The code above most likely doesn't need many changes for your own implementation except:

* Give it a proper name instead of "MyEnum", something like e.g. "MidiInputDevice". Note the singular in the naming: This type represents one entry in the enumeration.
* Note the second type parameter `MyEnumDefinition` which connects your enum to its definition and should similarly be called "MidiInputDeviceDefinition"

##### 2. Provide available entries

Derive from `DynamicEnumDefinitionBase` to implement the class that provides the available entries of your enum to the system. Here you only have to override two functions: One that can return a list of current enum-entries as strings and another one that tells the system when your enum-entries have changed.

```csharp
public class MyEnumDefinition : DynamicEnumDefinitionBase<MyEnumDefinition>
{
    //return the current enum entries
    protected override IReadOnlyDictionary<string, object> GetEntries()
    {
    }

    //inform the system that the enum has changed
    protected override IObservable<object> GetEntriesChangedObservable()
    {
    }

    //optionally disable alphabetic sorting
    protected override bool AutoSortAlphabetically => false; //true is the default
}
```

Implementations here will vary depending on your usecase. A simple example could look like this:

```csharp
public class ComPortDefinition : DynamicEnumDefinitionBase<ComPortDefinition>
{
    protected override IObservable<object> GetEntriesChangedObservable()
    {
        return HardwareChangedEvents.HardwareChanged;
    }

    protected override IReadOnlyDictionary<string, object> GetEntries()
    {
        Dictionary<string, object> portNames = new Dictionary<string, object>();

        foreach(var portName in NetSerialPort.GetPortNames()
            .Where(n => n.StartsWith("com", StringComparison.InvariantCultureIgnoreCase)))
        {
            //the return dictionary holds the names of the entries as key with an optional "tag"
            //here the tag is null but you can provide any object that you want to associate with the entry
            portNames[portName] = null;
        }

        return portNames;
    }
}
```

For using dynamic enums in VL, see: [Enumerations](https://thegraybook.vvvv.org/reference/language/enumerations.html#dynamic-enums).

### Choice Providers

A [dynamic enum](#dynamic-enums) limits an input to its entries, which works as long as the list doesn't depend on anything else. Some choices do: the resolutions a camera offers depend on which device is connected to the node, and the paths into an object depend on the object. Such a list can't be written as an enum, because what is valid is only known in the context of the node. For these cases there are choice providers. The editor asks the provider for suggestions while the user types, and the pin still accepts any text, so your node has to validate its input. Mark the input with the `ChoiceProvider` attribute and implement `IChoiceProvider`. The editor creates the provider (it needs a public parameterless constructor) and asks it for the choices:

```csharp
using VL.Core.Import;

public static class Greeter
{
    public static string Greet([ChoiceProvider(typeof(GreetingChoiceProvider))] string greeting, string name)
        => $"{greeting}, {name}!";
}

public sealed class GreetingChoiceProvider : IChoiceProvider
{
    public Task<IReadOnlyList<ChoiceEntry>?> GetChoicesAsync(IChoiceContext context, CancellationToken cancellationToken)
    {
        IReadOnlyList<ChoiceEntry>? choices = [new("Hello"), new("Hi"), new("Good morning")];
        return Task.FromResult(choices);
    }
}
```

The choices show up in the order the provider returns them. A `ChoiceEntry` has a `Value`, which is what gets inserted, and an optional `Label`. If a label contains a tab, the part after it is shown as secondary text, for example the type behind a name. Return `null` if there is nothing to offer, for example because the node isn't running, and the editor falls back to a plain input.

A choice can also set the type arguments of a generic node. Give the `ChoiceEntry` its `TypeArguments`, and picking the choice fills in the node's type parameters. The `PublicChannel` node works this way: its `Path` pin offers the names of the existing channels, and picking one also sets the node's type to the type of that channel's values, so the user doesn't have to choose it separately. The type arguments go to the type parameters that the inputs named in `ChoiceProviderRequires` don't determine, in the order the node declares them. If more than one is free, name the pins that show the types with `TypePins` on the `ChoiceProvider` attribute.

To base the choices on the node itself, use the `IChoiceContext`: `ReadInputAsync` reads the value of another input pin and `ReadInstanceAsync` the process instance of the node. Both run your delegate on the thread of the runtime, so return an immutable result. Name the inputs your provider reads with `[ChoiceProviderRequires("Input")]` on the provider class. If the choices change over time, also implement `IChoiceNotifier`.

A patch that wraps such a node passes the choices on: a pin that was created by the autoconnect of the node's pin inherits the provider, as long as the patch has the inputs named by `ChoiceProviderRequires`.

The standard libraries come with a few providers you can use directly, for example [`ValuePathChoiceProvider`](https://github.com/vvvv/VL.StandardLibs/blob/main/VL.Core/src/ValuePathChoiceProvider.cs) for paths into an object (such as `Settings.Position.X`) and [`ChannelChoiceProvider`](https://github.com/vvvv/VL.StandardLibs/blob/main/VL.Core/src/Reactive/ChannelChoiceProvider.cs) for the names of global channels.
