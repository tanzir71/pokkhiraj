# Pokkhiraj (পক্ষীরাজ)

[**Play in your browser**](https://tanzir71.github.io/pokkhiraj/) · [Controls](#controls) · [About me](#about-me)

Pokkhiraj is a helicopter rescue and supply game set in Bangladesh. You have one helicopter, six minutes per day and three marks to lose. A post nearby can hold for two minutes. Another is half a minute away and has 38 seconds left. Which one gets the team in your cabin?

[![A Chil flies over Chengi Valley as Chapalish calls for a team. The radio shows a 22-second flight and 6 minutes 26 seconds remaining.](readme/chengi.png)](https://tanzir71.github.io/pokkhiraj/)

## Your first flight

Choose **New tour**, leave Chengi Valley and Autumn selected, then open the **Morning board**. Start at Dighinala. Select **Board** to load a team. Watch the radio for the first call. The two times on each row tell you how long the flight takes and how long the post has left.

Tap a call for a guided flight, or steer yourself. High clears obstacles. Low is for approaching a post, landing or lifting someone out. Stop inside the ring and wait for the team to walk out. If there are wounded people aboard, take them to a camp.

You can trade fuel for a second team, promise a post you’re on the way, or move drums to a camp before its pump runs dry. Pick an upgrade after each day. Every third day brings a bigger job, then the front moves.

## Controls

| Action                          | Keyboard or mouse                 | Phone in landscape   |
| ------------------------------- | --------------------------------- | -------------------- |
| Fly                             | WASD or arrows                    | Left stick           |
| Change altitude                 | Shift                             | Go high or Go low    |
| Brake and land                  | Hold Space                        | Release the stick    |
| Promise a call                  | 1–5                               | Number beside a call |
| Drop, collect or lift           | E                                 | Action button        |
| Release cargo                   | Q                                 | Release              |
| Pin a nest with soldiers aboard | Hold F or aim and hold left mouse | Hold Pin             |
| Lamp                            | L                                 | Pause menu           |
| Flight map                      | M                                 | Tap the map          |
| Pause                           | Esc                               | Pause button         |

On a gamepad, use the left stick to fly and the right stick to aim. A changes altitude, B brakes, X acts and Y releases cargo. Hold the right bumper to pin a nest.

Progress stays in this browser. **Past tours** lets you export a copy or add records from another device. You can save a PNG of the day’s flight path from Pause. Wait for **Offline copy ready** in Settings before disconnecting.

## About me

I’m [Tanzir Rahman](https://tanziro.com/), a UX and product design engineer. I studied economics and worked with data before I started designing tools for financial analysts.

In [Thirteen Rivers](https://tanzir71.github.io/thirteen-rivers/), I put players at the helm of a boat in Bangladesh. Pokkhiraj takes the same map into the air. I designed the radio around two questions. How long will the flight take? How long can the people calling you wait? Putting those times side by side makes it easier to decide when to change course.

[Portfolio](https://tanziro.com/) · [More projects](https://github.com/tanzir71)

## Run locally

Use Node.js 24 and run `npm ci`, then `npm run dev`. The production build uses strict TypeScript, Vite, Three.js and WebGL. Flight advances at 60 fixed steps per second. The game has no backend.

```sh
npm run build
npm run preview -- --port 4297
```

Run `npm test` for the flight, saves, dispatch and endurance checks. With the preview running and Chrome installed, run `npm run play` for 60 seconds of flight on each screen size, `node tests/flows.mjs` for the touch menus and storage checks, and `npx tsx tests/days.mjs` for aircraft, night flights and day changes. Set `OFFLINE=1` to reload without a connection. The browser run also supports `BROWSER=msedge`, `firefox` and `webkit` with the corresponding browsers installed.

GitHub Pages serves the static files in [docs](docs/) from the main branch. The map is simplified for play. All posts, aircraft, operations and events are fictional. [Map, audio and asset credits](handover/credits.md).
