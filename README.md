# Galactus: Cosmic Hunger

Steer Galactus through space, drain planets before they go dark, and fend off defense drones with the Cosmic Wave. Each round lasts 60 seconds and gets faster as it goes. The game runs in a browser using HTML, CSS, and JavaScript.

![Screenshot of Galactus: Cosmic Hunger](./image.png)

Bug reports, playtest feedback, and pull requests are welcome. If you’re looking for a first contribution, try reproducing a gameplay issue, improving keyboard accessibility or visual cues, or adding a test for a round you found tricky.

## Play locally

```sh
git clone https://github.com/KomangArinanda/galactus-cosmic-hunger.git
cd galactus-cosmic-hunger
```

Open `index.html` in a desktop browser and select **Start**.

| Key | Action |
| --- | --- |
| Arrow keys | Steer Galactus as he moves automatically |
| Space | Fire the Cosmic Wave when its ring is full |
| Esc | Pause or resume the round |

## Contribute

1. Check the [open issues](https://github.com/KomangArinanda/galactus-cosmic-hunger/issues) or open one to share a bug or idea. For bugs, include your browser, the steps to reproduce the issue, and what you expected to happen.
2. Fork the repository and make your change on a branch. Start at [the game page](index.html), [the browser controls and rendering](galactus/game.js), or [the round rules](galactus/round.js).
3. Play a round in your browser and run the automated tests from the repository root with Node.js.

   ```sh
   node --test
   ```

4. Open a pull request with a short description of the change and how you tested it. For visual changes, include a screenshot or a short recording.

The [game specification](SPEC.md) explains the round rules and is written in Indonesian.
