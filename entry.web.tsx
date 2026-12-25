import { registerRootComponent } from 'expo';
import { lazy, Suspense } from 'react';

// The website, the demo app at /?app, or the launch film at /?film.
const asked = new URLSearchParams(window.location.search);
const app = asked.has('app');
if (app) document.documentElement.classList.add('app');
const Page = lazy(() => (app ? import('./App') : asked.has('film') ? import('./film/Film') : import('./site/Site')));

registerRootComponent(() => <Suspense fallback={null}><Page /></Suspense>);
