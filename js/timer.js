/*
 * timer.js - hold-to-start speedcubing timer state machine.
 *
 * States: idle -> holding -> ready -> running -> idle
 */
(function (root) {
  'use strict';

  function formatTime(ms) {
    if (typeof ms !== 'number' || !isFinite(ms) || ms < 0) return '–';
    var minutes = Math.floor(ms / 60000);
    var seconds = (ms % 60000) / 1000;
    if (minutes > 0) return minutes + ':' + seconds.toFixed(2).padStart(5, '0');
    return seconds.toFixed(2);
  }

  class Timer {
    constructor(options) {
      options = options || {};
      this.holdDelay = options.holdDelay || 300;
      this.onUpdate = options.onUpdate || function () {};
      this.onFinish = options.onFinish || function () {};

      this.state = 'idle';
      this.startTime = 0;
      this.elapsed = 0;
      this.lastTime = 0;
      this.holdStart = 0;
      this._readyTimeout = null;
      this._raf = null;
      this._tick = this._tick.bind(this);
    }

    _emit() {
      this.onUpdate(this);
    }

    press() {
      if (this.state === 'running') {
        this.stop();
        return;
      }
      if (this.state !== 'idle') return;
      this.state = 'holding';
      this.holdStart = performance.now();
      this.elapsed = 0;
      this._emit();
      var self = this;
      this._readyTimeout = setTimeout(function () {
        self._readyTimeout = null;
        if (self.state === 'holding') {
          self.state = 'ready';
          self._emit();
        }
      }, this.holdDelay);
    }

    release() {
      if (this.state === 'holding') {
        if (this._readyTimeout !== null) {
          clearTimeout(this._readyTimeout);
          this._readyTimeout = null;
        }
        this.state = 'idle';
        this._emit();
      } else if (this.state === 'ready') {
        this.start();
      }
    }

    start() {
      this.state = 'running';
      this.startTime = performance.now();
      this.elapsed = 0;
      this._emit();
      this._tick();
    }

    startNow() {
      if (this.state !== 'idle') return false;
      this.start();
      return true;
    }

    _tick() {
      if (this.state !== 'running') return;
      this.elapsed = performance.now() - this.startTime;
      this._emit();
      this._raf = requestAnimationFrame(this._tick);
    }

    stop() {
      if (this.state !== 'running') return;
      this.elapsed = performance.now() - this.startTime;
      if (this._raf !== null) {
        cancelAnimationFrame(this._raf);
        this._raf = null;
      }
      this.lastTime = this.elapsed;
      this.state = 'idle';
      this._emit();
      this.onFinish(this.elapsed);
    }
  }

  root.Timer = Timer;
  root.formatTime = formatTime;
})(typeof window !== 'undefined' ? window : globalThis);
