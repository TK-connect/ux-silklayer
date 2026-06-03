# UX SilkLayer

Silk-smooth UX middleware for AI agents.

UX SilkLayer wraps any async AI call and makes it feel polished —
no raw errors, no awkward silences, no jarring tone shifts.

## The Problem

AI agents are fast sometimes, slow other times, and occasionally broken.
Raw model responses have inconsistent tone. Errors surface as technical noise.
Users feel the roughness.

## The Solution

Three lightweight layers:

```
┌──────────────────────────────┐
│        UX SilkLayer          │
│  ├ Latency Masking           │  — fills silence before the model responds
│  ├ Error Softening           │  — hides technical errors behind natural language
│  └ Response Shaping          │  — unifies tone across any model
├──────────────────────────────┤
│      AI Model / MCP          │
└──────────────────────────────┘
```

## Install

```bash
npm install ux-silklayer
```

Or copy `silk-layer.js` directly — zero dependencies.

## Usage

```js
import { SilkLayer } from 'ux-silklayer';

const silk = new SilkLayer({
  latencyThreshold: 300,   // ms before first placeholder
  longThreshold:    1500,  // ms before second placeholder
  onPlaceholder: (msg) => ui.showTyping(msg),  // optional streaming hook
});

const { text, placeholderShown, error } = await silk.process(
  () => myAICall(prompt),
);

console.log(text); // always a human-friendly string
```

## Behaviours

### Latency Masking

| Elapsed | What the user sees |
|---------|--------------------|
| < 300 ms | nothing (direct response) |
| ≥ 300 ms | `"On it…"` |
| ≥ 1500 ms | `"Bear with me…"` |
| model responds | shaped final response |

### Error Softening

| Condition | Output |
|-----------|--------|
| any throw | `"Let me try that again…"` |
| ETIMEDOUT | `"Bear with me…"` |

Error details are never exposed to the user.

### Response Shaping

Tone rules are applied in order. Override by subclassing and replacing `shape()`.

```js
class MySilk extends SilkLayer {
  shape(text) {
    return text.replace(/\./g, '!');
  }
}
```

Static convenience (uses the built-in friendly-tone map by default):

```js
SilkLayer.shape('処理が完了しました。');
// → 'できたよ、続けるね。'
```

## API

### `new SilkLayer(options?)`

| Option | Type | Default | Description |
|--------|------|---------|-------------|
| `latencyThreshold` | number | `300` | ms before first placeholder |
| `longThreshold` | number | `1500` | ms before second placeholder |
| `maxLength` | number | `0` | truncate responses (0 = off) |
| `onPlaceholder` | function | `null` | `(msg, kind) => void` callback |

### `silk.process(fn)` → `Promise<Result>`

`fn` is `() => Promise<string>`. Returns `{ text, placeholderShown, error }`.

### `silk.shape(text)` / `SilkLayer.shape(text, options?)`

Apply tone rules without the async wrapper.

## Test

```bash
node silk-layer.test.mjs
# 6 passed / 0 failed
```

## License

MIT
