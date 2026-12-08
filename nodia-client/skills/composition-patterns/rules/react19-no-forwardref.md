---
title: React 19 API Changes
impact: MEDIUM
impactDescription: cleaner component definitions and context usage
tags: react19, refs, context, hooks
---

## React 19 refs and context

React 19 function components can accept `ref` as a prop. For new components use the prop with the type of the forwarded node. Preserve the established interface when wrapping a library component with its own ref contract. [React 19](https://react.dev/blog/2024/12/05/react-19#ref-as-a-prop).

```tsx
import type { ComponentPropsWithRef } from 'react'

function SearchInput({ ref, ...props }: ComponentPropsWithRef<'input'>) {
  return <input ref={ref} {...props} />
}
```

`useContext(Context)` works for a context read at the top of the component. React's `use(Context)` also supports conditional context reads when the component calls it during render. Follow the surrounding code and keep provider boundaries explicit. [use](https://react.dev/reference/react/use) · [useContext](https://react.dev/reference/react/useContext).
