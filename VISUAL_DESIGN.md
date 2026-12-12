# Edge Overlord site visuals

The page follows the scale of the game. A small isometric room gives way to server hardware and then a network that crosses continents. The workstation model comes from the game capture scene. The rack and globe are built in Three.js for the introduction.

- **Isometric cutaway** keeps the old PC, desk, bed and rug in view as the visitor rotates the room.
- **Hardware in layers** brings the drawers into place when a visitor selects the datacenter.
- **Visible network traffic** shows links forming and packets moving between cities when a visitor selects the globe.

The page uses charcoal for the stage, cream for the room and headings, amber for the play action and network links, and green for hardware activity and the selected view. The camera moves through a short arc so the open side of the room stays visible. Scroll entries happen once. The trailer keeps its own playback controls and does not start automatically.

The stage responds to dragging and arrow keys. Automatic motion can be paused and follows the operating system's reduced-motion preference. Rendering pauses while the stage is offscreen. The still image, introduction, video and play link also work when WebGL is unavailable.

After the trailer, the desk-to-network story pins its stage and chapter copy while the visitor scrolls. Scroll position drives the camera and the progress through each scene. The chapter buttons jump to the same sequence by keyboard or touch. Reduced motion keeps the three chapter poses steady, and each pose has a WebP fallback rendered from the corresponding 3D scene.
