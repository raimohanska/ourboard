import * as L from "lonna"
import { Component, FunctionComponent, h } from "preact"
import { useLayoutEffect, useRef, useState } from "preact/hooks"

// Glue between Lonna, which holds the application state, and Preact, which renders it.

export function useOnce<T>(init: () => T): T {
    return useState(init)[0]
}

/** A Lonna scope that ends when the component unmounts. */
export function useScope(): L.Scope {
    const scope = useOnce(() => {
        const scope = L.createScope()
        // Started right away, so that properties in this scope can be read during the first render.
        scope.start()
        return scope
    })
    // Ended in a layout effect, because Preact runs passive effect cleanups only after the next paint,
    // and never registers them for a component that unmounts before its first paint. The end waits
    // for a task, for two reasons. Removing the elements can fire events, like blur, whose handlers
    // still use the scope. And fast refresh runs the cleanup of a component that stays mounted, and
    // runs the effect again in its next render, which must then keep the scope.
    const ending = useRef(false)
    useLayoutEffect(() => {
        ending.current = false
        return () => {
            ending.current = true
            setTimeout(() => {
                if (ending.current) scope.end()
            })
        }
    }, [scope])
    return scope
}

/**
 * Preact also calls ref callbacks with null when unmounting. That is ignored, so that subscribers
 * of the atom don't need to handle null after the element has been there.
 */
export function useElementRef<E extends Element>(atom: L.Atom<E | null>): (element: E | null) => void {
    return useOnce(() => (element: E | null) => {
        if (element) atom.set(element)
    })
}

export function useProperty<V>(property: L.Property<V>, isEqual: (a: V, b: V) => boolean = Object.is): V {
    const value = property.get()
    const rendered = useRef(value)
    rendered.current = value
    const [, setVersion] = useState(0)
    useLayoutEffect(() => {
        const update = (newValue: V) => {
            if (!isEqual(newValue, rendered.current)) setVersion((v) => v + 1)
        }
        update(property.get()) // In case the value changed between rendering and subscribing
        return property.onChange(update)
    }, [property])
    return value
}

/**
 * Gives each item of a list its own property. When each item is rendered by a `memo` component
 * that gets its item as a property, a change to one item renders only that item again, and the
 * list itself renders again only when items are added, removed or reordered.
 */
export function useListItems<A, K>(list: L.Property<A[]>, getKey: (item: A) => K): [K, L.Property<A>][] {
    const state = useOnce(() => {
        // The items are looked up from an index that is built once for each version of the list.
        const current = L.atom(list.get())
        let indexed: A[] | undefined
        let index = new Map<K, A>()
        function find(items: A[], key: K) {
            if (items !== indexed) {
                indexed = items
                index = new Map(items.map((item) => [getKey(item), item]))
            }
            return index.get(key)
        }
        return {
            current,
            keys: L.view(current, (items) => items.map(getKey)),
            find,
            properties: new Map<K, L.Property<A>>(),
        }
    })
    useLayoutEffect(() => {
        state.current.set(list.get()) // In case the list changed between rendering and subscribing
        return list.onChange(state.current.set)
    }, [list])
    const keys = useProperty(state.keys, shallowEqualArrays)

    const keySet = new Set(keys)
    for (const key of state.properties.keys()) {
        if (!keySet.has(key)) state.properties.delete(key)
    }
    return keys.map((key) => {
        let property = state.properties.get(key)
        if (!property) {
            // A removed item keeps its last value until its component unmounts.
            let last: A
            property = L.view(state.current, (items) => (last = state.find(items, key) ?? last))
            state.properties.set(key, property)
        }
        return [key, property]
    })
}

/**
 * Renders the component again only when one of its props changes, like React.memo. Preact has
 * `memo` only in preact/compat, which also changes how all elements and events behave.
 */
export function memo<P extends object>(render: FunctionComponent<P>): FunctionComponent<P> {
    class Memo extends Component<P> {
        shouldComponentUpdate(nextProps: P) {
            return !shallowEqualObjects(this.props, nextProps)
        }
        render(props: P) {
            return h(render, props)
        }
    }
    return Memo as unknown as FunctionComponent<P>
}

function shallowEqualArrays<A>(a: A[], b: A[]) {
    return a.length === b.length && a.every((x, i) => Object.is(x, b[i]))
}

function shallowEqualObjects(a: object, b: object) {
    const aKeys = Object.keys(a)
    return (
        aKeys.length === Object.keys(b).length &&
        aKeys.every((key) => Object.is(a[key as keyof typeof a], b[key as keyof typeof b]))
    )
}
