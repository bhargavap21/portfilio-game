# Portfolio game

A personal site you can walk around: a small open city where every building is a job, project or role,
plus a plain resume page for anyone who just wants to read.

- `/` the city (React Three Fiber, Rapier physics). WASD, Shift to run, Space to jump, mouse to look, E to read.
- `/resume` the same content as a plain, static page. It also ships inside `/` for search engines.
- `/?at=<site id>` drops you at one site's entrance, e.g. `/?at=ouroboros`.

## Content is data

Everything you read in the game comes from two files:

- `content/profile.json` – experience, projects, leadership, education, skills.
- `content/world.json` – where each site stands in the city and which profile entry it shows (`ref`).

Adding a project is one entry in `profile.json` and one site in `world.json`. `npm run check:content`
fails if a site points at nothing, two sites share a block, or a phone number, email address or
Mobius revenue/user numbers slipped in. Run it before every content change.

## How the city works

- The city is a grid of 48 m chunks (`components/game/City.tsx`). Each chunk's buildings come from a
  seeded random generator, so every visitor sees the same city and nothing is stored.
- Only chunks within `viewRadius` render, and only the 3×3 around the player get colliders. This is the
  groundwork for streaming real assets (glTF with LODs) per chunk later.
- Hand-built sites (`Pois.tsx`) and the house (`Home.tsx`) reserve their chunk; procedural buildings
  stay out of it.
- Cars (`Traffic.tsx`) are kinematic bodies on the central 8×8 roads; they push you, they don't run you over.

## Develop

```bash
npm install
npm run dev      # http://localhost:3000
npm run build
```

## Deploy

Import the GitHub repo in Vercel (framework: Next.js, no settings needed). Every pull request then gets
its own preview URL.
