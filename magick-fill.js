// ==UserScript==
// @name         Magick Fill
// @namespace    https://tampermonkey.net/
// @version      1.0
// @description  Fixes site compatibility, removes blurs/animations, and optimizes performance for old Android Marshmallow browsers.
// @author       sky
// @match        *://*/*
// @run-at       document-start
// @grant        none
// ==/UserScript==

(function () {
    'use strict';

    var isYouTube = window.location.hostname.indexOf('youtube.com') !== -1;

    /* 1. CSS OPTIMIZATION & GLASSMORPHISM REMOVAL */
    var injectStyles = function () {
        var style = document.createElement('style');
        style.id = 'legacy-android-fix';
        style.textContent = '' +
            '*, *::before, *::after {' +
            '    -webkit-backdrop-filter: none !important;' +
            '    backdrop-filter: none !important;' +
            '    filter: none !important;' +
            '    animation: none !important;' +
            '    transition: none !important;' +
            '    box-shadow: none !important;' +
            '    text-shadow: none !important;' +
            '    will-change: auto !important;' +
            '}' +
            '[style*="backdrop-filter"], [class*="glass"], [class*="blur"], [class*="modal"], [class*="backdrop"], [class*="overlay"] {' +
            '    background-color: #121212 !important;' +
            '    color: #ffffff !important;' +
            '}' +
            'html, body {' +
            '    scroll-behavior: auto !important;' +
            '}' +
            '[class*="sticky-player"], [class*="floating-video"], [id*="google_ads"], [class*="ad-container"], [class*="taboola"], [class*="outbrain"], iframe[src*="doubleclick"] {' +
            '    display: none !important;' +
            '}';

        if (isYouTube) {
            style.textContent += '' +
                '#cinematics, #cinematic-container, .ytp-ambient-lighting { display: none !important; }' +
                '#video-title, h1.ytd-watch-metadata, yt-formatted-string, #description-text, #content-text { color: #f1f1f1 !important; }' +
                '#metadata-line span, #byline { color: #aaaaaa !important; }';
        }

        var target = document.head || document.documentElement;
        if (target) {
            target.appendChild(style);
        } else {
            document.addEventListener('DOMContentLoaded', function () {
                document.head.appendChild(style);
            });
        }
    };

    injectStyles();

    /* 2. PASSIVE LISTENERS FOR SMOOTH TOUCH SCROLLING */
    var originalAddEventListener = EventTarget.prototype.addEventListener;
    EventTarget.prototype.addEventListener = function (type, listener, options) {
        var modifiedOptions = options;
        if (['scroll', 'touchmove', 'touchstart', 'wheel', 'mousemove'].indexOf(type) !== -1) {
            if (typeof options === 'boolean') {
                modifiedOptions = { capture: options, passive: true };
            } else if (typeof options === 'object' && options !== null) {
                modifiedOptions = options;
                modifiedOptions.passive = true;
            } else {
                modifiedOptions = { passive: true };
            }
        }
        return originalAddEventListener.call(this, type, listener, modifiedOptions);
    };

    /* 3. FPS CAPPING (Skipped on YouTube) */
    if (!isYouTube) {
        var MAX_FPS = 30;
        var lastFrameTime = 0;
        var originalRAF = window.requestAnimationFrame;
        if (originalRAF) {
            window.requestAnimationFrame = function (callback) {
                return originalRAF.call(window, function (timestamp) {
                    if (timestamp - lastFrameTime >= (1000 / MAX_FPS)) {
                        lastFrameTime = timestamp;
                        callback(timestamp);
                    } else {
                        originalRAF.call(window, callback);
                    }
                });
            };
        }
    }

    /* 4. MEDIA OPTIMIZATION */
    var optimizeImages = function () {
        if (typeof MutationObserver === 'undefined') return;
        var observer = new MutationObserver(function (mutations) {
            for (var i = 0; i < mutations.length; i++) {
                var added = mutations[i].addedNodes;
                for (var j = 0; j < added.length; j++) {
                    if (added[j].tagName === 'IMG') {
                        added[j].setAttribute('loading', 'lazy');
                        added[j].setAttribute('decoding', 'async');
                        if (added[j].hasAttribute('srcset')) {
                            added[j].removeAttribute('srcset');
                        }
                    }
                }
            }
        });
        observer.observe(document.documentElement, { childList: true, subtree: true });
    };

    optimizeImages();

    /* 5. ESSENTIAL JS POLYFILLS */
    if (typeof globalThis === 'undefined') {
        window.globalThis = window;
    }

    if (!Object.fromEntries) {
        Object.fromEntries = function (entries) {
            if (!entries) return {};
            var obj = {};
            for (var i = 0; i < entries.length; i++) {
                var pair = entries[i];
                obj[pair[0]] = pair[1];
            }
            return obj;
        };
    }

    if (!Array.prototype.flat) {
        Array.prototype.flat = function (depth) {
            var d = depth || 1;
            return d > 0
                ? this.reduce(function (acc, val) {
                    return acc.concat(Array.isArray(val) ? val.flat(d - 1) : val);
                }, [])
                : this.slice();
        };
    }

    if (!Promise.allSettled) {
        Promise.allSettled = function (promises) {
            return Promise.all(
                promises.map(function (p) {
                    return Promise.resolve(p).then(
                        function (value) { return { status: 'fulfilled', value: value }; },
                        function (reason) { return { status: 'rejected', reason: reason }; }
                    );
                })
            );
        };
    }

    if (typeof window.queueMicrotask !== 'function') {
        window.queueMicrotask = function (callback) {
            Promise.resolve().then(callback).catch(function (err) {
                setTimeout(function () { throw err; }, 0);
            });
        };
    }

    if (!isYouTube && !('IntersectionObserver' in window)) {
        window.IntersectionObserver = function (callback) {
            this.observe = function (element) {
                callback([{ isIntersecting: true, target: element }], this);
            };
            this.unobserve = function () {};
            this.disconnect = function () {};
        };
    }

    if (!('ResizeObserver' in window)) {
        window.ResizeObserver = function (callback) {
            this.observe = function (element) {
                callback([{ target: element }], this);
            };
            this.unobserve = function () {};
            this.disconnect = function () {};
        };
    }

    /* 6. CORE-JS CDN INJECTION */
    var injectCorePolyfills = function () {
        var polyfillScript = document.createElement('script');
        polyfillScript.src = 'https://cdnjs.cloudflare.com/ajax/libs/core-js/3.32.0/minified.js';
        polyfillScript.async = false;
        var target = document.head || document.documentElement;
        if (target) {
            target.insertBefore(polyfillScript, target.firstChild);
        }
    };

    injectCorePolyfills();
})();