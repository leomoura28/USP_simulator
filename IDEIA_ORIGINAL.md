# Ideia original do projeto

Este arquivo preserva a especificacao original usada para definir o simulador da piscina
olimpica do Pacaembu.

## Prompt original

Create a Python script using Blender's `bpy` API (or a Three.js / WebGL JavaScript implementation) that programmatically generates a 100% photorealistic 3D digital twin simulation of the Pacaembu Olympic swimming pool complex (São Paulo, Brazil) configured for a short-course 25-meter competition across the width of the 50m pool, specifically designed as a synthetic dataset generator for training YOLO / computer vision models.

SCENE ARCHITECTURE & GEOMETRY:
- Ground and Deck: A concrete outdoor aquatic complex deck (approx. 70m x 45m) with realistic concrete tile textures, perimeter drainage grates, and handrails.
- Pool Dimensions: Exact 50.0m length x 25.0m width x 2.2m depth, recessed into the concrete deck with tiled pool coping, lane markings, and depth markers.
- Short-Course 25m Configuration: Install 20 transverse lanes running across the 25m width of the pool (spaced ~2.5m apart along the 50m length).
  - Each of the 20 lanes must feature realistic floating anti-wave lane ropes (alternating small red, blue, and yellow segmented disc floats, with red markers on the first and last 5 meters).
  - Concrete/GRP competitive starting blocks at the lane ends on the side deck with numerical markers (1 to 20).
  - Backstroke flags and lane turn indicators appropriately spaced.
- Background Environment: Open-air concrete tiered bleachers on the long side (matching the Pacaembu hillside tribune), basic perimeter fencing, shade umbrellas, timing board/scoreboard structure, and distant tree line/foliage.

WATER & PHYSICALLY-BASED RENDERING (PBR):
- Water Mesh: Subdivided plane with wave/ripple displacement (ocean modifier or noise displacement with 0.15m max wave amplitude).
- Material (Water): Translucent glass/water material with IOR 1.333, transmission 1.0, subtle volume absorption (cyan-blue tint, hex #1A8C9E / #2AA8B8), specular roughness ~0.05, and sharp animated normal map displacement for ripples.
- Caustics & Underwater: Under-water pool floor with dark blue lane guide tiles and realistic caustic patterns projected onto the bottom.
- Foam / Wake: Dynamic localized white particle spray / foam planes behind and around swimmer locations.

SWIMMERS (YOLO AGENTS):
- Procedural Swimmers: Instantiate 10 to 25 low-to-medium-poly human swimmer figures in competition swimwear (swim caps, goggles, jammers/suits) distributed randomly across the 25m lanes.
- Poses: Swimmers in active freestyle, breaststroke, and butterfly swimming poses, partially submerged with churning water / splash effects.
- Variability for Synthetic Training: Add random variations to swimmer positions, cap colors, body orientations, arm positions, and immersion levels.

LIGHTING & CAMERA (DATASET VIEW):
- Natural Outdoor Lighting: High-intensity sun lamp (warm sunlight, daylight white balance ~5500K) combined with an outdoor sky HDRI / environment texture for natural soft ambient lighting, reflections, and realistic water specular highlights.
- Broadcast/Observation Camera: Elevated, angled camera positioned on the bleachers side looking down obliquely across the pool at an angle of roughly 25-35 degrees, matching security/broadcast camera views at Pacaembu.
- Field of View (FOV): ~50-60mm equivalent, framed to capture the entire pool and immediate deck.

DATASET GENERATION / BOUNDING BOX CODE:
- Programmatically calculate the 2D screen-space bounding boxes (xmin, ymin, xmax, ymax in normalized YOLO [class, x_center, y_center, width, height] format) for all swimmers visible in the camera view using world-to-camera projection.
- Include a batch loop that randomizes:
  1. Sun angle/elevation (midday, afternoon, overcast).
  2. Water turbidity, ripple amplitude, and wind direction.
  3. Swimmer lane assignments, distance along the 25m lane, and stroke phase.
  4. Camera tilt/pan slightly (+/- 2 degrees) to prevent overfitting.
- Output: Save high-resolution PNG render alongside matching YOLO .txt annotation file for each frame.
