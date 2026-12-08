# 3D Portrait Model Drop-In (`me.glb`)

Place your exported 3D bust model at:

```
public/models/me.glb
```

### Supported Export Formats (Zero Code Changes Required)
1. **Raw Meshy Image-to-3D `.glb`**: Automatically normalized, centered, studio-lit, and paired with our anatomical scroll-driven camera orbit (`Full Bust → Ear [Experience] → Left Cortex [Research] → Right Cortex [Projects & OSS] → Eyes [Life]`).
2. **`intro3d.com` or Blender `.glb`**: If the `.glb` contains baked `CameraAction` animation tracks, `focus-*` empty anchors, or meshes named with `/eye/i`, the 3D stage automatically detects and activates them!

Until `public/models/me.glb` is placed here, `/home/` renders a sculptural studio placeholder bust wearing an Argentina #10 striped jersey so you can preview the full scroll choreography and interactions immediately.
