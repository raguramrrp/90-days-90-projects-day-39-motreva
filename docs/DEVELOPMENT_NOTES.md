# MOTRÉVA — Development Notes

- **Direct Three.js Integration:** `ShowroomViewport.tsx` manages a single persistent `WebGLRenderer`, `PMREMGenerator` environment map, and `OrbitControls` instance inside a `useRef` to guarantee 60 FPS orbiting and zero scene rebuilds when swapping paints, wheels, trims, or interior materials.
- **Asset Strategy:** `scripts/generate_vehicles.py` uses `trimesh` + `numpy` Catmull-Rom spline lofting to create smooth multi-part GLB vehicles with 62 named component nodes and zero external copyright risk.
- **Authoritative Pricing:** Frontend state never computes authoritative totals for persistence; `POST /api/configurator/price` and `POST /api/configurator/garage` always recompute from database records.
