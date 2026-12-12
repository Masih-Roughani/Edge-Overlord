# Edge Overlord

The Persian and English project site for Edge Overlord, a browser tycoon about growing a network of edge datacenters from a single workstation.

[Project site](https://masih-roughani.github.io/Edge-Overlord/) · [Play the game](https://edge-overlord.masihroughani2005-ia3os.arvanedge.ir/)

The landing page opens with an interactive Three.js showcase. It starts with the game's workstation, then offers a server rack and a globe with animated network traffic. It uses the original 20-second trailer with Persian and English text tracks. GitHub Pages serves the site from the root of `main`. The playable game runs on ArvanCloud Edge Computing.

Preview locally with `python -m http.server 8080` from this directory. The game room is exported as `assets/room.glb.gz`. The globe boundaries are simplified from [Natural Earth](https://www.naturalearthdata.com/). Three.js and the fonts are self-hosted, with licenses in `assets/`.

See [VISUAL_DESIGN.md](VISUAL_DESIGN.md) for the staging and motion choices.
