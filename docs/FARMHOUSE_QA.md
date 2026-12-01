# Farmhouse verification

The approved slice adds one alpine farmhouse to the east terrace of the existing meadow. A real west-facing doorway at local +Z connects the stone path to the single room. Indoor movement uses an eye-level camera, wall and furniture collision, and an exit trigger only within the passage. The strategy snapshot is restored on exit. Reduced motion uses the same destination and collision rules.

## Browser visual review

The exterior and interior were compared with the approved [design board](../design/farmhouse/concept.png) and the original valley images. The first browser pass showed a pale, nearly continuous roof, a bright ceiling hotspot and grass at the wall edges. The second pass added individual irregular slate courses, adjusted the camera to frame the house with the falls and corrected the floor perimeter. The final pass refined the path stones, furnishings and lighting. Room fill is applied to house materials, alongside the outdoor sun, environment and shadow map.

The gabled silhouette, scale, open threshold and layered surfaces follow the concept. The interior has fewer small props and less directional daylight detail than the design image. Its hearth is unlit. [Exterior](../evidence/farmhouse/release/exterior.jpg) · [Threshold](../evidence/farmhouse/release/threshold.jpg) · [Interior](../evidence/farmhouse/release/interior.jpg) · [Returned view](../evidence/farmhouse/release/return.jpg)

## Test routes

- Select the rendered roof, enter, verify the camera crosses the threshold, walk and turn inside, change graphics settings and light, resize to 1920 × 1080, pause with Esc, leave by button and compare the saved strategy pose.
- Enter by keyboard in reduced-motion mode, walk into a wall and table, return through the actual door, and verify that the strategy controls reappear.
- Block one farmhouse texture request and verify fallback materials, status feedback and a working route.
- Re-run the existing valley routes for camera, settings, context restoration, missing terrain assets, small screens and deterministic captures.

Automated geometry checks cover the sampled foundation height, approach path, doorway, interior walls and furniture. [Site survey](FARMHOUSE_HANDOFF.md) · [Asset sources](ASSETS.md)
