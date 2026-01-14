import { Buffer } from 'buffer';

declare global {
    interface Window {
        Buffer: typeof Buffer;
    }
}

// Polyfill Buffer for ExcelJS
if (typeof window !== 'undefined') {
    window.Buffer = Buffer;
    if (!(window as any).global) {
        (window as any).global = window;
    }
}
