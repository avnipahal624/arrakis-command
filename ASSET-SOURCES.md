# Arrakis Command • visual sources

## Supplied film imagery

All paths below are relative to `public/assets/`. The archives are named `WhatsApp Unknown 2026-12-17 at …` and individual photographs `WhatsApp Image 2026-12-17 at …`. All sixteen originals were matched by SHA-256 to the uploads. Cropping, framing, lighting overlays and masks happen at display time. No image generation was used in this edition. The original mockups informed the layout only.

The uploader supplied these files for this private adaptation. The photographer, original publication links and redistribution terms were not provided. No license to the underlying films, stills, character likenesses or poster art is conveyed by this project. Review permissions before wider distribution.

| Local file | Archive | Original file | Use |
| --- | --- | --- | --- |
| `backgrounds/aftermath.jpg` | 10.40.56 PM.zip | 10.37.50 PM.jpeg | Fleet destruction debrief |
| `backgrounds/crimson.jpg` | 10.40.56 PM.zip | 10.37.50 PM (1).jpeg | Crimson Wastes |
| `backgrounds/fortress.jpg` | 10.40.56 PM.zip | 10.37.51 PM.jpeg | Silent Fortress |
| `backgrounds/shore.jpg` | 10.40.56 PM.zip | 10.37.51 PM (1).jpeg | Local records |
| `backgrounds/storm.jpg` | 10.40.56 PM.zip | 10.37.49 PM.jpeg | Storm and resource failure debrief |
| `backgrounds/survivors.jpg` | 10.40.56 PM.zip | 10.37.50 PM (2).jpeg | Evacuation summary |
| `characters/assembly.jpg` | 10.41.00 PM.zip | 10.39.37 PM.jpeg | Other Modes and crew portraits in briefings, live advice, investigations, garage and results |
| `characters/portraits.jpg` | 10.41.00 PM.zip | 10.39.38 PM.jpeg | Chani briefing radio strip |
| `characters/portraits.webp` | Single upload | 10.39.38 PM.webp | Stilgar worm warning radio strip |
| `creatures/strike.jpg` | 10.40.56 PM.zip | 10.37.53 PM (1).jpeg | Worm emergence |
| `effects/barrage.jpg` | 10.40.56 PM.zip | 10.37.49 PM (2).jpeg | Doomsday sky and briefing |
| `terrain/basin.jpg` | 10.40.56 PM.zip | 10.37.52 PM (1).jpeg | Shattered Basin, basalt tile texture |
| `terrain/depot.jpg` | 10.40.56 PM.zip | 10.37.52 PM.jpeg | Base marker |
| `terrain/dunes.jpg` | 10.40.56 PM.zip | 10.37.53 PM.jpeg | Title, settings, first district, common terrain under the live grid |
| `vehicles/flight.jpg` | 10.40.56 PM.zip | 10.37.49 PM (1).jpeg | Success and the independently moving evacuation transport |
| `vehicles/rescue.jpg` | 10.40.56 PM.zip | 10.37.52 PM (2).jpeg | Harvester, Endless and Sandbox setup, storm dust |

## Additional local images

- `textures/mars.jpg` — Solar System Scope, [Mars 2K](https://www.solarsystemscope.com/textures/download/2k_mars.jpg), [texture catalog](https://www.solarsystemscope.com/textures/). [Creative Commons Attribution 4.0 International](https://creativecommons.org/licenses/by/4.0/). The map is projected onto a rotating sphere, tinted, lit and overlaid with fictional mission locations. The flat atlas uses the same source.
- `equipment/crawler.jpg` — NASA / Kim Shiflett, [Crawler Transporter 2 Trek, KSC-20160323-PH-KLS02_0010](https://images.nasa.gov/details/KSC-20160323-PH-KLS02_0010), [JPEG](https://images-assets.nasa.gov/image/KSC-20160323-PH-KLS02_0010/KSC-20160323-PH-KLS02_0010~large.jpg). Garage backdrop and equipment close-ups. Hotspots represent fictional equipment.
- `effects/eclipse.jpg` — NASA / Aubrey Gemignani, [2017 Total Solar Eclipse, NHQ201708210104](https://images.nasa.gov/details/NHQ201708210104), [JPEG](https://images-assets.nasa.gov/image/NHQ201708210104/NHQ201708210104~small.jpg). Masked and tinted in the campaign sky.

Both NASA images follow the [NASA media usage guidelines](https://www.nasa.gov/nasa-brand-center/images-and-media/). NASA-produced material is generally not subject to US copyright. Credit is retained, no NASA endorsement is implied and no third-party rights are claimed.

## Interface and typography

- [Cinzel Project Authors](https://github.com/NDISCOVER/Cinzel) and [Barlow Project Authors](https://github.com/jpt/barlow), including Barlow Condensed. SIL Open Font License 1.1, Latin files bundled from Fontsource.
- [Lucide contributors](https://github.com/lucide-icons/lucide), ISC, including Feather portions by Cole Bemis under MIT. See `licenses/` for notices.
- Existing interface symbols, including the masthead and spice symbol, are vector UI. The game draws dynamic routes, chart traces, hazard cells, lighting and particles with SVG, CSS and Canvas. No web image requests are needed during play.

## Windward Gate expedition

The three WebP plates in public/assets/basin are compressed copies of original, user-approved generated concepts for this project. The gate appears at the title, the runner in the field guide and successful debrief, and the breach on mission loss. The playable world is built at runtime from geometry, noise textures, procedural sky and sound in src/basin. Three.js is distributed under the MIT license, included in licenses/three.txt.
