# Mood Weather Machine

A responsive, offline browser toy that turns five moods into fictional weather forecasts. Each mood changes the forecast copy, colors, and animated sky.

## Run

Open `index.html` in a modern browser. It has no build step, external dependency, network request, or API key.

## Play

Pick a mood to update the forecast. Check **Metric** to switch from Fahrenheit and mph to Celsius and km/h. Your choice carries over when you change moods or replay the forecast. The bureau reports temperature, condition, wind, drama probability, and visibility entirely in your browser.

Use the arrow keys to move between moods. Home and End jump to the first and last mood. On a narrow screen, **Generate my forecast** brings the weather card into view. The weekday refreshes when you return to the tab.

**Pin for comparison** keeps one mood as a reference. Select any other mood to see how the temperature, wind and chance of drama changed. A move from 18% to 87% is a difference of 69 percentage points. Switch units at any time. Each reading is rounded before subtraction so the comparison matches the displayed numbers. Unpin or reload to clear the reference.

## Check

Run `npm run check` and `npm test` with Node.js. Tests cover each pair in both unit systems. Set `CHROME_BIN` to a Chrome or Chromium executable to also run browser checks locally. These run automatically on Linux GitHub Actions.

## License

MIT. See `LICENSE`.
