/**
 * Goes in the `default` of a `switch` that must handle every type of event.
 * When all of them are handled, no value is left and its type is `never`. When
 * someone adds a new type and forgets it, the type check fails at this call.
 */
export function assertNever(value: never): never {
  throw new Error(`Not handled: ${JSON.stringify(value)}`);
}
