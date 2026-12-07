# SIZE CHART. maintenance

- Use vanilla browser HTML, CSS and JavaScript. Keep the application static and suitable for a GitHub Pages repository subdirectory. Use relative asset paths.
- Keep UI labels in English and default measurement labels in Thai. Communicate with the project owner in Thai. Preserve the monochrome UI, keyboard focus and narrow-screen layout.
- Keep conversions and output formatting in `model.js`. Round only after converting from centimeters. Preserve the exact manually edited text until the user explicitly regenerates or clears it.
- Preserve entered values across changes to selections and presets. Presets contain configuration only. Keep confirmation before operations that discard saved user data.
- Store session data locally using the versioned key in `app.js`. If the schema changes, preserve compatibility with existing sessions.
- Maintain the app shell list in `sw.js` and increment its cache version when shipping changed assets. Keep cache cleanup limited to the app scope.
- Run `node --test tests/model.test.mjs` and verify interactive changes from a local HTTP server. Test narrow screens, manual mode, clipboard and offline reload when relevant.
- Await explicit approval before public deployment.
