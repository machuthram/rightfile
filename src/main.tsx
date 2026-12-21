import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import { DeviceProvider } from '@/state';
import { App } from '@/App';

// The component libraries style dark mode by a .dark class; RightFile follows the device's setting.
const dark = matchMedia('(prefers-color-scheme: dark)');
const theme = () => document.documentElement.classList.toggle('dark', dark.matches);
theme(); dark.addEventListener('change', theme);

createRoot(document.getElementById('root')!).render(<StrictMode><DeviceProvider><App /></DeviceProvider></StrictMode>);
if ('serviceWorker' in navigator && import.meta.env.PROD) navigator.serviceWorker.register('sw.js').catch(() => {});
