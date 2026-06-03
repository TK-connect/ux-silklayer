/**
 * UX SilkLayer
 * silk-layer.js — Core middleware
 *
 * Wraps any async AI call with:
 *   1. Latency Masking  — placeholder text before the model responds
 *   2. Error Softening  — friendly messages instead of raw errors
 *   3. Response Shaping — soft, consistent tone
 *
 * @license MIT
 */

const PLACEHOLDERS = [
  'On it…',
  '考えをまとめてるところ',
  '続けるね',
];

const ERROR_MSGS = {
  timeout:   'Bear with me…',
  reconnect: '話を続けるね',
  default:   'Let me try that again…',
};

const TONE_RULES = [
  [/処理が完了しました。/g, 'できたよ、続けるね。'],
  [/です。/g, 'だよ。'],
  [/ます。/g, 'ね。'],
  [/ました。/g, 'たよ。'],
  [/してください。/g, 'してね。'],
];

export class SilkLayer {
  /**
   * @param {object} options
   * @param {number} options.latencyThreshold  ms before first placeholder (default 300)
   * @param {number} options.longThreshold     ms before second placeholder (default 1500)
   * @param {number} options.maxLength         truncate responses longer than this (default 0 = off)
   * @param {Function} options.onPlaceholder   called when placeholder is shown (for streaming UIs)
   */
  constructor(options = {}) {
    this.latencyThreshold = options.latencyThreshold ?? 300;
    this.longThreshold    = options.longThreshold    ?? 1500;
    this.maxLength        = options.maxLength        ?? 0;
    this.onPlaceholder    = options.onPlaceholder    ?? null;
  }

  /**
   * Wrap an async AI call.
   * @param {Function} fn  async () => string
   * @returns {Promise<{ text: string, placeholderShown: boolean, error: boolean }>}
   */
  async process(fn) {
    let timers = [];
    let placeholderShown = false;
    let longShown = false;

    const cleanup = () => timers.forEach(t => clearTimeout(t));

    const placeholderRace = new Promise(resolve => {
      timers.push(setTimeout(() => {
        placeholderShown = true;
        const msg = PLACEHOLDERS[Math.floor(Math.random() * PLACEHOLDERS.length)];
        if (this.onPlaceholder) this.onPlaceholder(msg, 'short');
        resolve({ _placeholder: true, msg });
      }, this.latencyThreshold));

      timers.push(setTimeout(() => {
        longShown = true;
        if (this.onPlaceholder) this.onPlaceholder(ERROR_MSGS.timeout, 'long');
      }, this.longThreshold));
    });

    try {
      const winner = await Promise.race([fn(), placeholderRace]);

      if (winner && winner._placeholder) {
        // placeholder won — wait for the real result
        const real = await fn();
        cleanup();
        return { text: this.shape(real), placeholderShown: true, error: false };
      }

      cleanup();
      return { text: this.shape(winner), placeholderShown, error: false };

    } catch (err) {
      cleanup();
      const kind = err?.code === 'ETIMEDOUT' ? 'timeout' : 'default';
      return { text: ERROR_MSGS[kind], placeholderShown, error: true };
    }
  }

  /**
   * Apply tone rules to a response string.
   */
  shape(text) {
    if (typeof text !== 'string') return String(text ?? '');
    let out = text;
    for (const [re, rep] of TONE_RULES) out = out.replace(re, rep);
    if (this.maxLength > 0 && out.length > this.maxLength) {
      out = out.slice(0, this.maxLength) + '…';
    }
    return out;
  }

  /**
   * Convenience: just shape text without the async wrapper.
   */
  static shape(text, options = {}) {
    return new SilkLayer(options).shape(text);
  }
}
