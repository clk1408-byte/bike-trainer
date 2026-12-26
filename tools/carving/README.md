# The carved mountain

Makes `tools/rides/carvings/rushmore.json`. Needs numpy, scipy, scikit-image, rasterio, pyproj, pyfqmr and pillow; about 6 GB of memory and ten minutes.

1. `python3 ground.py FOLDER`: the laser-scanned ground around the real mountain.
2. `python3 heads.py`: the four heads. It needs `faces.npz` in the work folder, the proportions of the four faces, which is private and not in this repository.
3. `python3 mountain.py`: the scanned shape, about twice the real size, with rock detail and a hollow for the heads.
4. `python3 light.py light 0 1`, `python3 light.py light 0 1 wide`, `python3 light.py mesh`: sunlight, shade and the full shape.
5. `python3 pack.py`: simplifies and packs it.

`CARVE_WORK` names the work folder (`carving-work` if not set).
