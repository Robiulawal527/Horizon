"""Moving AI octile files, interpreted with our documented cardinal movement rules."""

import math  # Scenario reference distances must be finite, even though they are unused.


def parse_map(text):
    lines = text.splitlines()  # Preserve map-row characters instead of stripping terrain data.
    if len(lines) < 4 or lines[0].strip() != 'type octile' or lines[3].strip() != 'map':  # Check the supported format.
        raise ValueError('Invalid map header')  # Unknown encodings require explicit interpretation.
    height_parts, width_parts = lines[1].split(), lines[2].split()  # Read named dimensions.
    if len(height_parts) != 2 or height_parts[0] != 'height' or len(width_parts) != 2 or width_parts[0] != 'width':
        raise ValueError('Invalid map dimensions')  # Do not mistake another header field for a size.
    try:
        height, width = int(height_parts[1]), int(width_parts[1])  # Dimensions must be integers.
    except ValueError as error:
        raise ValueError('Invalid map dimensions') from error  # Normalize a malformed numeric header.
    body = lines[4:]  # Terrain starts after the four header lines.
    if height < 1 or width < 1 or len(body) != height or any(len(row) != width for row in body):  # Verify every dimension.
        raise ValueError('Map dimension mismatch')  # Empty/truncated/ragged imports are not valid maps.
    if any(character not in '.G@OTSW' for row in body for character in row):  # Standard map symbols only.
        raise ValueError('Unsupported terrain')  # Custom benchmark sets need a separately documented mapping.
    return [[1 if ch in '.G' else 2 if ch == 'S' else 0 for ch in row] for row in body]  # Roads/ground=1, swamp=2, other symbols blocked.


def parse_scen(text):
    lines = text.splitlines()  # Scenarios are a header followed by fixed-width tabular rows.
    if not lines or lines[0].split() not in (['version', '1'], ['version', '1.0']):  # Accept the supported version only.
        raise ValueError('Invalid scenario header')  # An unknown version must not be silently guessed.
    scenarios = []  # Maintain file order for reproducible scenario selection.
    for line in lines[1:]:  # The first line contains no pathfinding problem.
        if not line.strip():  # Blank trailing lines carry no scenario.
            continue  # Ignore harmless blank lines.
        parts = line.split()  # Standard Moving AI names have no embedded whitespace.
        if len(parts) != 9:  # Bucket/map/width/height/startX/startY/goalX/goalY/reference.
            raise ValueError('Invalid scenario')  # Prevent reading shifted/missing columns.
        try:
            width, height = int(parts[2]), int(parts[3])  # Scenario dimensions must match the eventual map.
            start = (int(parts[5]), int(parts[4]))  # Convert source (x,y) into project (row,column).
            goal = (int(parts[7]), int(parts[6]))  # Apply the same conversion to the goal.
            reference = float(parts[8])  # Keep provenance but do not use octile distance as a cardinal reference.
        except ValueError as error:
            raise ValueError('Invalid scenario numeric fields') from error  # Report malformed input clearly.
        if width < 1 or height < 1 or not math.isfinite(reference) or reference < 0:  # Reject meaningless dimensions/distances.
            raise ValueError('Invalid scenario dimensions or reference distance')  # No incompatible reference comparison is performed.
        if any(not (0 <= p[0] < height and 0 <= p[1] < width) for p in (start, goal)):  # Endpoint coordinates must fit declared bounds.
            raise ValueError('Scenario endpoint outside map dimensions')  # A later caller must also check blocked terrain.
        scenarios.append({'map': parts[1], 'width': width, 'height': height, 'start': start, 'goal': goal, 'octile_reference_unused': reference})  # Return original reference explicitly marked unused.
    return scenarios  # Compute independent UCS cardinal reference costs when benchmarking imports.
