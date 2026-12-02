# Coming from React Native and Expo

Like React Native, Svelte Native runs your JavaScript on the device and draws native views, but what it draws and how you write it are different: each element is a SwiftUI view, you write Svelte components instead of React components, and the app runs on iPhone and iPad, not Android.

## Components

| React Native                     | Svelte Native                                                                  |
| -------------------------------- | ------------------------------------------------------------------------------ |
| `<View>`                         | `<vstack>`, `<hstack>`, or `<zstack>`                                          |
| `<Text>`                         | `<p>` for a block of text, or `<span>` inside text                             |
| `<Pressable onPress>`            | `<button onclick>`, or `ontap` on any element                                  |
| `<TextInput value onChangeText>` | `<input type="text" bind:value>`                                               |
| `<Switch>`                       | `<input type="checkbox" bind:checked>`                                         |
| `<ScrollView>`                   | `<scrollview>`                                                                 |
| `<FlatList data renderItem>`     | `<sn-list>` with `{#each}`                                                     |
| `<Image source={{ uri }}>`       | `<img src>`                                                                    |
| `<Modal>`                        | `<sheet>` or `<fullscreencover>`                                               |
| `<ActivityIndicator>`            | `<progress>`                                                                   |
| `StyleSheet.create`              | Modifier attributes, such as `padding` and `background`                        |
| NativeWind classes               | [Tailwind](tailwind.md) classes, which are built in                            |

## State

| React                       | Svelte                                                 |
| --------------------------- | ------------------------------------------------------ |
| `useState`                  | `$state`                                               |
| `useMemo`                   | `$derived`                                             |
| `useEffect`                 | `$effect`                                              |
| A `ref` to a view           | `ref()` from `@sveltenative/swiftui`, with `{@attach}` |
| Context                     | `setContext` and `getContext`                          |
| `children` and render props | Snippets                                               |

Svelte updates only the elements whose values changed, so there is no `memo`, `useCallback`, or dependency array.

## Layout

Stacks lay out the way SwiftUI's do, not with flexbox: each child takes the size it needs, and the stack places the children in a row or column with the `spacing` you set. Use `<spacer />` to push children apart and `maxwidth="infinity"` to let a child fill the width. The Tailwind `flex` and `grid` classes switch a stack to CSS layout, with `grow` and `shrink`; see [Layouts](layouts.md).

## Expo Router and Expo modules

Routes are files, as in Expo Router, and they use SvelteKit's names; see [Routing](routing.md).

| Expo                                                                                  | Svelte Native                                                                                        |
| ------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| `app/_layout.tsx`                                                                     | `src/routes/+layout.svelte`                                                                          |
| `app/todos/[id].tsx`                                                                  | `src/routes/todos/[id]/+page.svelte`                                                                 |
| `router.push("/todos/2")`                                                             | `goto("/todos/2")` from `$app/navigation`                                                            |
| `router.back()`                                                                       | `back()` from `$app/navigation`                                                                      |
| `useLocalSearchParams()`                                                              | `page.params` from `$app/state`                                                                      |
| `<Link href>`                                                                         | `<Link href>` from `@sveltenative/swiftui/kit`                                                       |
| `expo-haptics`, `expo-clipboard`, `expo-secure-store`, `expo-sharing`, `expo-linking` | The built-in `haptics`, `clipboard`, `secureStorage`, `share`, and `links` modules                   |
| AsyncStorage                                                                          | `localStorage`                                                                                       |
| The Expo Modules API                                                                  | A [native module](native-modules.md) written in Swift                                                |
| EAS Update                                                                            | None. Ship JavaScript changes as app updates, as [Releasing to the App Store](app-store.md) explains |

Expo UI's SwiftUI components also draw SwiftUI from JavaScript, inside a React Native app, whereas Svelte Native draws the whole app with SwiftUI.
