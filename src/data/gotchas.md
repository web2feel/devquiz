# Gotcha sheet: HTML, CSS, JavaScript, React

Things that look right and aren't. Skim the night before. For each line, ask "could I explain why?"

---

## JavaScript

### Event loop order
Sync code, then **all microtasks** (`.then`, `await` continuations, `queueMicrotask`), then **one macrotask** (`setTimeout`, events, I/O), then microtasks again.

```js
console.log(1)
setTimeout(() => console.log(2))
Promise.resolve().then(() => console.log(3))
console.log(4)
// 1 4 3 2
```
`setTimeout(fn, 0)` is never "now". Code after `await` is a microtask.

### Scope and hoisting
| | hoisted? | before declaration |
|---|---|---|
| `var` | yes, as `undefined` | `undefined` |
| `let` / `const` | yes, but in the TDZ | `ReferenceError` |
| function declaration | fully | works |
| function expression / arrow | only the variable | `TypeError: not a function` |
| `class` | TDZ | `ReferenceError` |

- `var` in a loop shares one binding: `for (var i=0;i<3;i++) setTimeout(()=>log(i))` prints `3 3 3`. With `let` it prints `0 1 2`.
- `const` stops reassignment, not mutation.

### `this`
- It is set by **how a function is called**, not where it is defined. Arrows capture `this` from where they are defined.
- `const f = obj.method; f()` loses `this` (`undefined` in strict mode and modules). Fix with `.bind`, an arrow wrapper, or call it as `obj.method()`.
- Don't use an arrow function as an object method that needs `this`.
- Class field arrows (`handle = () => {}`) are bound per instance.

### Coercion and equality
```
"5" + 1 → "51"      "5" - 1 → 4       [] + [] → ""      [] + {} → "[object Object]"
null == undefined → true      null == 0 → false      NaN === NaN → false
"" == 0 → true      "0" == false → true      [] == false → true
typeof null → "object"      typeof NaN → "number"      0.1 + 0.2 !== 0.3
```
- Default to `===`. Use `Number.isNaN` and `Object.is` for NaN edge cases.
- Objects compare by reference: `{} === {}` is `false`.
- `||` skips any falsy value (`0`, `''`, `false`). `??` skips only `null` and `undefined`. `0 || 5` gives `5`, `0 ?? 5` gives `0`.
- Destructuring defaults apply only to `undefined`: `const {a = 1} = {a: null}` gives `a === null`.

### Arrays and objects
- `sort()` with no comparator is **lexicographic** (`[10,9,1].sort()` gives `[1,10,9]`) and **mutates**. Use `(a,b) => a-b`.
- `['1','2','3'].map(parseInt)` gives `[1, NaN, NaN]`, because `map` passes the index as the radix.
- `map`, `filter` and `slice` return new arrays. `push`, `splice`, `sort`, `reverse` mutate. `toSorted` and `toReversed` don't.
- `reduce` on an empty array with no initial value throws.
- Spread and `Object.assign` are **shallow**. Use `structuredClone` for a deep copy. `Object.freeze` is shallow too.
- `JSON.stringify` drops `undefined`, functions and symbols in objects (they become `null` in arrays). `NaN` and `Infinity` become `null`. `Date` becomes an ISO string. `BigInt` throws. It can't handle cycles.
- `for...in` iterates keys, including inherited ones. `for...of` iterates values of iterables.

### Async
- `forEach(async ...)` does **not** wait. Use `for...of` with `await`, or `await Promise.all(arr.map(...))`.
- `await` in a sequential loop is slow when the calls are independent. Use `Promise.all`.
- `Promise.all` rejects on the first failure. `allSettled` never rejects. `race` takes the first to settle. `any` takes the first fulfilled.
- `fetch` **doesn't reject on 404 or 500**. Check `res.ok`. It rejects only on network failure.
- An `async` function always returns a promise, and a thrown error becomes a rejection.
- `try { return promise } catch {}` doesn't catch the rejection. Use `return await promise`.
- A `.then(handler)` that doesn't `return` breaks the chain, so the next `.then` gets `undefined`.
- `finally` overrides: `try { return 1 } finally { return 2 }` gives `2`.

### Modules and classes
- ES imports are static, hoisted and **live bindings** (not copies). `export default` and named exports are not interchangeable.
- Class methods are non-enumerable. Calling a class without `new` throws. In a subclass, call `super()` before touching `this`.
- `#private` fields are truly private. `_x` is only a convention.

---

## React

### State
- `setCount(count + 1)` three times in one handler adds **1**. Use `setCount(c => c + 1)` to add 3. Updates are batched and the closure holds the old value.
- State is a snapshot per render. `console.log(state)` right after `setState` shows the old value.
- **Never mutate state** (`arr.push`, `obj.x = 1`). The reference is unchanged, so there is no re-render. Create a new array or object.
- `useState(expensive())` runs every render. `useState(() => expensive())` runs once.
- Don't store derived data in state. Compute it during render.
- Don't copy props into state unless you want to ignore later prop changes.
- Setting state to the same value (by `Object.is`) bails out.

### Effects
- The dependency array lists every reactive value the effect reads. Missing deps cause **stale closures**. Objects, arrays and functions created in render are new each time, so they re-fire the effect (or loop it).
- `[]` runs after mount only. No array runs after every render. An effect that sets state with no deps loops forever.
- Return a cleanup function (unsubscribe, clear timer, abort). It runs before the next effect and on unmount.
- Strict Mode in dev mounts, unmounts and mounts again, to expose missing cleanup. It is not a bug and doesn't happen in production.
- Fetch race: a slow old response can overwrite a newer one. Use an `ignore` flag or `AbortController`.
- `useEffect(async () => ...)` is wrong, because it returns a promise instead of a cleanup. Define an async function inside and call it.
- `useEffect` runs after paint. `useLayoutEffect` runs before paint and blocks it.
- You often don't need an effect: event handlers for user actions, render-time computation for derived values, `key` to reset state.

### Rendering
- **Keys** must be stable and unique among siblings. Index keys break reorder, insert and delete, because state and inputs stick to the wrong item. Changing a `key` remounts and resets state.
- `{count && <X />}` renders a literal `0`. Use `count > 0 && ...`.
- `onClick={handle()}` calls it during render. Use `onClick={handle}` or `onClick={() => handle(id)}`.
- Defining a component **inside** another component remounts it every render.
- Hooks must be called at the top level, in the same order every render, never inside `if` or loops.
- `useRef` changes don't re-render. Don't read or write `ref.current` during render.
- A controlled input needs both `value` and `onChange`. Switching between `undefined` and a value flips it between uncontrolled and controlled.

### Performance
- `React.memo` is a shallow prop comparison. Inline objects, arrays and functions as props defeat it unless wrapped in `useMemo` or `useCallback`.
- `useMemo` and `useCallback` help only when the result goes to a memoised child or is expensive. Everywhere else they add cost.
- Context: every consumer re-renders when the `value` reference changes. `value={{a, b}}` creates a new object each render, so memoise it or split contexts.
- Lists: virtualise long ones. `lazy` plus `Suspense` for code splitting. Measure before optimising.

### Redux Toolkit and testing
- Reducers may "mutate" the draft thanks to Immer. **Either mutate or return a new value, not both.**
- `createAsyncThunk` gives `pending`, `fulfilled` and `rejected` actions. Handle all three in `extraReducers`.
- React Testing Library queries: `getBy` throws if missing, `queryBy` returns `null` (use it to assert absence), `findBy` waits (async). Prefer `getByRole` and `userEvent` over `fireEvent`.
- Test behaviour the user sees, not implementation details like state or method names.

---

## CSS

### Cascade and specificity
- Order: `!important`, then inline, then **ID**, then **class / attribute / pseudo-class**, then **element**. Ties go to the **later** rule.
- `:where()` adds 0 specificity. `:is()` and `:not()` take their most specific argument.
- Inheritance: text properties (`color`, `font`, `line-height`) inherit. Box properties (`margin`, `border`, `padding`) don't.
- `@layer`: later layers beat earlier ones, and **unlayered styles beat all layers** regardless of specificity.
- Custom properties inherit and are resolved at use time.

### Box model and layout
- Use `box-sizing: border-box`. Otherwise width plus padding plus border overflows.
- **Margin collapse**: adjacent vertical margins combine into the larger one, including parent and first child. It doesn't happen in flex or grid items, with `overflow` other than `visible`, or with padding or border between.
- `display: inline` ignores `width`, `height` and vertical margins.
- `position: absolute` is placed against the nearest **positioned** ancestor (not static). `fixed` breaks if an ancestor has `transform`. `sticky` needs a `top` (or similar) and fails under an ancestor with `overflow: hidden / auto`.
- `z-index` works only on positioned elements and flex/grid items. A **stacking context** (from `position` plus `z-index`, `opacity < 1`, `transform`, `filter`, `isolation: isolate`) traps its children: a child can't escape above a sibling context.

### Flexbox and grid
- `justify-content` is the main axis and `align-items` is the cross axis. They swap with `flex-direction: column`.
- `flex: 1` means `1 1 0%`. Flex items have `min-width: auto`, so long content won't shrink. Fix with `min-width: 0` (also needed for `text-overflow`).
- `margin: auto` on a flex item absorbs free space.
- Grid: `repeat(auto-fit, minmax(200px, 1fr))` collapses empty tracks, while `auto-fill` keeps them. `fr` shares what's left after fixed sizes.
- Centering: `display: grid; place-items: center`.

### Units and responsive
- `rem` is relative to the root font size. `em` is relative to the element's own font size for most properties (and the parent's for `font-size`), so it compounds.
- Percentage `padding` and `margin` are relative to the containing block's **width**, even the vertical ones.
- `100vh` on mobile includes the address bar. Use `dvh`.
- Mobile-first means `min-width` media queries. Respect `prefers-reduced-motion`.
- Animate `transform` and `opacity` for smooth results, since they avoid layout. Animating `width`, `top` or `margin` triggers layout.
- Ellipsis needs three things: `overflow: hidden; text-overflow: ellipsis; white-space: nowrap`.

---

## HTML and accessibility

### Elements, forms and images

- Use real elements: `<button>` for actions, `<a href>` for navigation. A clickable `div` has no keyboard, role or focus.
- A `<button>` inside a `<form>` defaults to `type="submit"`. Set `type="button"` when you don't want a submit.
- Every input needs a label: `<label for="id">` or wrapping. A placeholder is not a label.
- `alt` text describes purpose. Use `alt=""` for decorative images, never leave the attribute off.
### ARIA and focus

- **First rule of ARIA**: use a native element if one exists. Bad ARIA is worse than none. Use `aria-label` when there is no visible text, `aria-live` for dynamic updates, `aria-expanded` for toggles.
- Never use a positive `tabindex`. `0` joins the tab order and `-1` is focusable only by script.
- Modals: move focus in, **trap** it, close on Esc, and **return focus** to the trigger.
### Structure, contrast and loading

- Contrast (WCAG AA): **4.5:1** for normal text, **3:1** for large text and UI components. Don't use colour as the only signal.
- Headings go in order and describe structure, not size. Use landmarks (`header`, `nav`, `main`, `footer`).
- Scripts: `defer` runs in order after parsing. `async` runs when downloaded, in any order. `type="module"` is deferred by default.
- `target="_blank"` should have `rel="noopener"` (modern browsers imply it).
- `srcset` and `sizes` for responsive images. `loading="lazy"` below the fold, but not on the LCP image.

---

## Browser, network, security, build

### Storage, CORS and XSS

- `localStorage` persists with no expiry and is readable by any script (so XSS can steal tokens). `sessionStorage` is per tab. **HttpOnly cookies** can't be read by JS. Set `Secure` and `SameSite` too, which also helps against CSRF.
- **CORS** is enforced by the browser, not the server. It doesn't protect your API from other clients. Non-simple requests (JSON `Content-Type`, custom headers, `PUT`/`DELETE`) trigger a **preflight** `OPTIONS`. `*` can't be used with credentials.
- XSS: never inject untrusted HTML (`dangerouslySetInnerHTML`, `innerHTML`). React escapes text by default. Add a CSP.
- **Anything in a client bundle is public**: `VITE_*` and `PUBLIC_*` env vars are shipped to the browser. Keep secrets on the server.
### Events and performance

- Debounce waits until activity stops (search box). Throttle caps the rate (scroll, resize).
- Event delegation uses bubbling: one listener on the parent, check `event.target`. `stopPropagation` and `preventDefault` do different things.
- Core Web Vitals: **LCP** (loading), **INP** (interaction, replaced FID), **CLS** (layout shift). Reserve image space to avoid CLS.
### Build and deploy

- Cache hashed asset filenames forever and don't cache the HTML. A single-page app needs a fallback rewrite to `index.html`.
- Tree shaking needs ES modules with no side effects. Source maps help debugging but leave them off the public deploy if they expose source.

---

## 12 predict-the-output drills

Say the result before you reveal it.

1. `console.log(typeof null, typeof undefined, typeof NaN)`

   > `"object" "undefined" "number"`

2. `[1,2,3].map(n => { n * 2 })`

   > `[undefined, undefined, undefined]`, because there is no `return`.

3. `0 || 'a'`, `0 ?? 'a'`, `'' ?? 'a'`

   > `'a'`, `0`, `''`

4. ```js
   for (var i = 0; i < 3; i++) setTimeout(() => console.log(i))
   ```

   > `3 3 3`, because `var` shares one binding.

5. ```js
   async function f() { console.log(1); await null; console.log(2) }
   f(); console.log(3)
   ```

   > `1 3 2`

6. `const a = [1,2,3]; const b = a; b.push(4); a.length`

   > `4`, because both names point to the same array.

7. `[..."ab"].concat([..."cd"]).join('-')`

   > `a-b-c-d`

8. ```js
   const o = { n: 1, get() { return () => this.n } }
   const g = o.get(); g()
   ```

   > `1`, because the arrow captured `this` from `get`.

9. In React: `onClick={() => { setN(n+1); setN(n+1) }}` with `n = 0`

   > `n` becomes `1`. Use the updater form to get 2.

10. `useEffect(() => { setX(obj) }, [obj])` where `obj` is built in render

    > Infinite loop: a new reference on every render.

11. `{items.length && <List />}` with `items = []`

    > Renders a literal `0`.

12. `.a { color: red }` after `#b .a { color: blue }`, and the element matches both

    > Blue: higher specificity beats later order.
