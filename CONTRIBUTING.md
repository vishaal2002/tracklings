# Contributing

Thanks for having a look.

**Found a bug?** Open an issue with the kit's name, the props you passed, your phone, and a screen recording if you can.

**Fixing something?** Before you send a pull request:

```sh
npm test
npm run typecheck
```

**Drawing a new character?** They live in `src/character/art.ts`, on a 100 x 100 grid with the feet at y = 92 and light from the top left. Scenes live in `src/kits`. After changing a drawing, run `npm run images` to redraw the notification and widget pictures.

A few house rules:

- Physics runs on the UI thread and stops when nothing moves.
- Every gesture has a screen reader action that does the same thing.
- Everything respects reduced motion.
- Built-in words never promise anything about money.
